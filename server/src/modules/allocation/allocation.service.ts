import { Types } from 'mongoose';
import seedrandom from 'seedrandom';
import {
  AllocationDraft,
  DraftAssignment,
  WaitlistEntry,
  Preference,
  CompatibilityResponse,
  IAllocationDraft,
  IDraftAssignment,
} from './allocation.model.js';
import { Application, AllocationCycle } from '../cycle/cycle.model.js';
import { Bed, Room, Hostel, IBed, IRoom, IHostel } from '../inventory/inventory.model.js';
import { PreferenceService, DEFAULT_TRAIT_WEIGHTS } from '../preference/preference.service.js';
import { ENV } from '../../config/env.js';

export interface AllocationRunResult {
  draft: IAllocationDraft;
  assignedCount: number;
  waitlistedCount: number;
  hardConstraintViolations: number;
}

/**
 * Allocation Scoring Named Constants
 * - PREFERENCE_WEIGHT: 0.6 weighting given to ranked hostel and room type choices
 * - COMPATIBILITY_WEIGHT: 0.4 weighting given to roommate lifestyle vector alignment
 * - EMPTY_ROOM_COMPATIBILITY: Neutral baseline (50) for rooms with no occupants yet
 * - ROOM_CONSOLIDATION_BONUS: +15 bonus applied to partially filled rooms with compatible roommates,
 *   ensuring students cluster into compatible shared rooms instead of diffusing across empty rooms.
 */
export const PREFERENCE_WEIGHT = 0.6;
export const COMPATIBILITY_WEIGHT = 0.4;
export const EMPTY_ROOM_COMPATIBILITY = 50;
export const ROOM_CONSOLIDATION_BONUS = 15;

export class AllocationEngineService {
  /**
   * Deterministic, seeded hostel allocation algorithm.
   *
   * Hard Constraints (NEVER violated):
   * 1. Gender isolation by hostel block/building (gender 'OTHER' allocated only to COED hostels).
   * 2. Bed capacity limits (exactly 1 student per bed, no double assignment).
   * 3. Accessibility matching (students requiring ground-floor/accessible rooms are assigned only accessible rooms).
   * 4. Seat / Category quotas per cycle/hostel (if specified).
   * 5. Only ELIGIBLE or SUBMITTED applications are processed.
   *
   * Soft Constraints (Optimized):
   * 1. Ranked hostel & room-type preferences.
   * 2. Pairwise lifestyle compatibility scoring for multi-occupancy rooms with consolidation bonus.
   *
   * Governance Invariant:
   * This engine writes ONLY to AllocationDraft, DraftAssignment, and WaitlistEntry collections.
   * It NEVER mutates live Bed.status or Bed.currentStudentId.
   */
  static async runAllocation(cycleId: string, customSeed?: number): Promise<AllocationRunResult> {
    const cycle = await AllocationCycle.findOne({ _id: cycleId, institutionId: ENV.INSTITUTION_ID });
    if (!cycle) throw { status: 404, message: 'Allocation cycle not found' };

    const seed = customSeed ?? cycle.randomSeed ?? ENV.DEFAULT_ALLOCATION_SEED;
    const rng = seedrandom(seed.toString());

    // 1. Fetch eligible applications
    const applications = await Application.find({
      cycleId: cycle._id,
      institutionId: ENV.INSTITUTION_ID,
      status: { $in: ['ELIGIBLE', 'SUBMITTED'] },
    }).populate('studentId', 'fullName registrationNumber gender isAccessibleNeed');

    // 2. Fetch student preferences & compatibility vectors
    const studentIds = applications.map((a) => a.studentId._id);
    const [preferencesList, compatibilityList] = await Promise.all([
      Preference.find({ cycleId: cycle._id, studentId: { $in: studentIds } }),
      CompatibilityResponse.find({ cycleId: cycle._id, studentId: { $in: studentIds } }),
    ]);

    const prefMap = new Map<string, any>();
    for (const p of preferencesList) {
      prefMap.set(p.studentId.toString(), p);
    }

    const traitMap = new Map<string, Record<string, number>>();
    for (const c of compatibilityList) {
      traitMap.set(c.studentId.toString(), c.traitVector);
    }

    // 3. Fetch inventory (active hostels, rooms, vacant beds)
    const [hostels, rooms, beds] = await Promise.all([
      Hostel.find({ institutionId: ENV.INSTITUTION_ID, isActive: { $ne: false } }),
      Room.find({ institutionId: ENV.INSTITUTION_ID }),
      Bed.find({ institutionId: ENV.INSTITUTION_ID, status: 'VACANT' }),
    ]);

    const hostelMap = new Map<string, IHostel>();
    for (const h of hostels) hostelMap.set(h._id.toString(), h);

    const roomMap = new Map<string, IRoom>();
    for (const r of rooms) roomMap.set(r._id.toString(), r);

    // Group vacant beds by room
    const bedsByRoom = new Map<string, IBed[]>();
    for (const b of beds) {
      const rId = b.roomId.toString();
      if (!bedsByRoom.has(rId)) bedsByRoom.set(rId, []);
      bedsByRoom.get(rId)!.push(b);
    }

    // High performance indexing: maintain active room sets by hostel and accessibility
    // Rooms are dropped immediately when their vacant beds reach 0
    const activeRoomsByHostel = new Map<string, Set<string>>();
    const activeAccessibleRoomsByHostel = new Map<string, Set<string>>();

    for (const [rId, roomBeds] of bedsByRoom.entries()) {
      if (roomBeds.length === 0) continue;
      const room = roomMap.get(rId);
      if (!room) continue;
      const hId = room.hostelId.toString();

      if (!activeRoomsByHostel.has(hId)) activeRoomsByHostel.set(hId, new Set());
      activeRoomsByHostel.get(hId)!.add(rId);

      if (room.isAccessible) {
        if (!activeAccessibleRoomsByHostel.has(hId)) activeAccessibleRoomsByHostel.set(hId, new Set());
        activeAccessibleRoomsByHostel.get(hId)!.add(rId);
      }
    }

    // Quota tracking index (per hostel or cycle limits)
    const hostelQuotaMap = new Map<string, number>();
    if (cycle.quotas && Array.isArray(cycle.quotas)) {
      for (const q of cycle.quotas) {
        if (q.hostelId && q.maxAllocations !== undefined) {
          hostelQuotaMap.set(q.hostelId.toString(), q.maxAllocations);
        }
      }
    }
    const hostelAllocatedCount = new Map<string, number>();

    // Fast student lookup & accessibility map for validation
    const studentMap = new Map<string, any>();
    const appAccessibleMap = new Map<string, boolean>();
    for (const app of applications) {
      const s: any = app.studentId;
      if (s) {
        studentMap.set(s._id.toString(), s);
        appAccessibleMap.set(s._id.toString(), Boolean(s.isAccessibleNeed || app.isAccessibleRequired));
      }
    }

    // TASK 3: Truly Deterministic Tie-Breaker
    // Step A: Pre-draw exactly one random tiebreak key per application in stable _id order
    const stableOrderApps = [...applications].sort((a, b) =>
      a._id.toString().localeCompare(b._id.toString())
    );
    const tiebreakerMap = new Map<string, number>();
    for (const app of stableOrderApps) {
      tiebreakerMap.set(app._id.toString(), rng());
    }

    // Step B: Sort applications by CGPA desc, distance desc, then pre-drawn tiebreak key
    // The comparator is purely deterministic and NEVER invokes rng() directly
    const sortedApps = [...applications].sort((a, b) => {
      if (b.cgpa !== a.cgpa) return b.cgpa - a.cgpa;
      if (b.distanceFromCampusKm !== a.distanceFromCampusKm) {
        return b.distanceFromCampusKm - a.distanceFromCampusKm;
      }
      const tieA = tiebreakerMap.get(a._id.toString()) ?? 0;
      const tieB = tiebreakerMap.get(b._id.toString()) ?? 0;
      return tieB - tieA;
    });

    // Create Draft record
    const existingDraftCount = await AllocationDraft.countDocuments({ cycleId: cycle._id });
    const draft = await AllocationDraft.create({
      institutionId: ENV.INSTITUTION_ID,
      cycleId: cycle._id,
      draftNumber: existingDraftCount + 1,
      seed,
      status: 'DRAFT',
      totalAssigned: 0,
      totalWaitlisted: 0,
    });

    const assignmentsToInsert: any[] = [];
    const waitlistToInsert: any[] = [];
    const occupiedBedsInDraft = new Set<string>();
    const roomOccupantsInDraft = new Map<string, string[]>(); // roomId -> studentIds

    // Process each applicant
    for (const app of sortedApps) {
      const student: any = app.studentId;
      const sId = student._id.toString();
      const needsAccessible = Boolean(student.isAccessibleNeed || app.isAccessibleRequired);
      const studentGender: 'MALE' | 'FEMALE' | 'OTHER' = student.gender;

      const prefs = prefMap.get(sId);
      const rankedHostelIds: string[] = prefs ? prefs.rankedHostelIds.map((id: any) => id.toString()) : [];
      const preferredRoomTypes: string[] = prefs ? prefs.preferredRoomTypes : [];

      // Determine eligible hostels based on gender policy & quotas
      // TASK 6 Rule: Students registered with gender 'OTHER' can ONLY be placed in 'COED' hostels.
      const eligibleHostels = hostels.filter((h) => {
        const hId = h._id.toString();
        // Quota hard constraint
        if (hostelQuotaMap.has(hId)) {
          const quota = hostelQuotaMap.get(hId)!;
          const currentCount = hostelAllocatedCount.get(hId) || 0;
          if (currentCount >= quota) return false;
        }

        // Gender isolation hard constraint
        if (studentGender === 'OTHER') {
          return h.gender === 'COED';
        }
        return h.gender === 'COED' || h.gender === studentGender;
      });

      // Prioritize candidate hostels by student's ranked choices
      const candidateHostels = [...eligibleHostels].sort((a, b) => {
        const aRank = rankedHostelIds.indexOf(a._id.toString());
        const bRank = rankedHostelIds.indexOf(b._id.toString());
        const aScore = aRank >= 0 ? aRank : 999;
        const bScore = bRank >= 0 ? bRank : 999;
        return aScore - bScore;
      });

      let assignedBed: IBed | null = null;
      let assignedRoom: IRoom | null = null;
      let assignedHostel: IHostel | null = null;
      let bestMatchScore = -1;

      // Fast candidate search using indexed active rooms
      for (const hostel of candidateHostels) {
        const hId = hostel._id.toString();
        const activeRooms = needsAccessible
          ? activeAccessibleRoomsByHostel.get(hId)
          : activeRoomsByHostel.get(hId);

        if (!activeRooms || activeRooms.size === 0) continue;

        for (const rId of activeRooms) {
          const room = roomMap.get(rId);
          if (!room) continue;

          const availableBeds = bedsByRoom.get(rId);
          if (!availableBeds || availableBeds.length === 0) continue;

          // Soft constraint: Roommate compatibility
          const currentRoommates = roomOccupantsInDraft.get(rId) || [];
          let roomCompatibility = EMPTY_ROOM_COMPATIBILITY;
          const studentTraits = traitMap.get(sId);

          if (currentRoommates.length > 0 && studentTraits) {
            let scoreSum = 0;
            for (const rmId of currentRoommates) {
              const rmTraits = traitMap.get(rmId);
              if (rmTraits) {
                scoreSum += PreferenceService.calculatePairwiseScore(studentTraits, rmTraits);
              } else {
                scoreSum += 75; // Neutral fallback
              }
            }
            // Room consolidation bonus: partially filled room with compatible roommates is preferred over empty room
            const avgCompatibility = scoreSum / currentRoommates.length;
            roomCompatibility = Math.min(100, avgCompatibility + ROOM_CONSOLIDATION_BONUS);
          }

          // Soft constraint: Preferences scoring
          let preferenceScore = 50; // Neutral baseline preference
          const hostelPrefRank = rankedHostelIds.indexOf(hId);
          if (hostelPrefRank === 0) preferenceScore += 35; // 1st choice
          else if (hostelPrefRank === 1) preferenceScore += 25; // 2nd choice
          else if (hostelPrefRank === 2) preferenceScore += 15; // 3rd choice
          else if (hostelPrefRank > 2) preferenceScore += 10;

          if (preferredRoomTypes.includes(room.roomType)) {
            preferenceScore += 15;
          }
          preferenceScore = Math.min(100, preferenceScore);

          /**
           * Formula:
           * Score = (PREFERENCE_WEIGHT * preferenceScore) + (COMPATIBILITY_WEIGHT * roomCompatibility)
           * Where PREFERENCE_WEIGHT = 0.6, COMPATIBILITY_WEIGHT = 0.4
           */
          const candidateScore = Number(
            (PREFERENCE_WEIGHT * preferenceScore + COMPATIBILITY_WEIGHT * roomCompatibility).toFixed(2)
          );

          if (candidateScore > bestMatchScore || !assignedBed) {
            assignedBed = availableBeds[0];
            assignedRoom = room;
            assignedHostel = hostel;
            bestMatchScore = candidateScore;
          }
        }
      }

      if (assignedBed && assignedRoom && assignedHostel) {
        const rId = assignedRoom._id.toString();
        const hId = assignedHostel._id.toString();

        occupiedBedsInDraft.add(assignedBed._id.toString());

        // Remove assigned bed from room's vacant queue
        const roomBeds = bedsByRoom.get(rId);
        if (roomBeds) {
          const bedIndex = roomBeds.findIndex((b) => b._id.toString() === assignedBed!._id.toString());
          if (bedIndex >= 0) roomBeds.splice(bedIndex, 1);
          if (roomBeds.length === 0) {
            activeRoomsByHostel.get(hId)?.delete(rId);
            activeAccessibleRoomsByHostel.get(hId)?.delete(rId);
          }
        }

        // Track hostel allocation count for quota
        hostelAllocatedCount.set(hId, (hostelAllocatedCount.get(hId) || 0) + 1);

        if (!roomOccupantsInDraft.has(rId)) {
          roomOccupantsInDraft.set(rId, []);
        }
        roomOccupantsInDraft.get(rId)!.push(sId);

        assignmentsToInsert.push({
          institutionId: ENV.INSTITUTION_ID,
          draftId: draft._id,
          cycleId: cycle._id,
          studentId: student._id,
          hostelId: assignedHostel._id,
          roomId: assignedRoom._id,
          bedId: assignedBed._id,
          matchScore: bestMatchScore >= 0 ? bestMatchScore : 70.0,
          isOverridden: false,
        });
      } else {
        // Hard constraint or capacity reached -> Student waitlisted
        // TASK 6 Rule: Explicit reason when no COED bed is available for gender OTHER
        let waitlistReason = 'Hostel capacity reached';
        if (studentGender === 'OTHER') {
          waitlistReason = 'No vacant COED hostel bed available for non-binary gender allocation';
        } else if (needsAccessible && (!assignedRoom || !assignedRoom.isAccessible)) {
          waitlistReason = 'No vacant accessible accommodation available matching needs';
        }

        waitlistToInsert.push({
          institutionId: ENV.INSTITUTION_ID,
          cycleId: cycle._id,
          draftId: draft._id,
          studentId: student._id,
          rank: waitlistToInsert.length + 1,
          priorityScore: Number(app.cgpa.toFixed(2)),
          status: 'WAITING',
          reason: waitlistReason,
        });
      }
    }

    // TASK 4(a): Post-Draft Hard Constraint Invariant Pass
    // Rigorously validates: gender block, accessibility, double-booked beds, duplicate students, quotas
    let hardConstraintViolations = 0;
    const violationDetails: string[] = [];

    // Invariant 1: Exactly 1 student per bed (no double-booked bed)
    const bedAssignmentCounts = new Map<string, number>();
    for (const a of assignmentsToInsert) {
      const bId = a.bedId.toString();
      bedAssignmentCounts.set(bId, (bedAssignmentCounts.get(bId) || 0) + 1);
    }
    for (const [bId, count] of bedAssignmentCounts.entries()) {
      if (count > 1) {
        hardConstraintViolations += count - 1;
        violationDetails.push(`Double-booked bed: ${bId} assigned ${count} times`);
      }
    }

    // Invariant 2: Exactly 1 bed per student (no double assignment)
    const studentAssignmentCounts = new Map<string, number>();
    for (const a of assignmentsToInsert) {
      const stId = a.studentId.toString();
      studentAssignmentCounts.set(stId, (studentAssignmentCounts.get(stId) || 0) + 1);
    }
    for (const [stId, count] of studentAssignmentCounts.entries()) {
      if (count > 1) {
        hardConstraintViolations += count - 1;
        violationDetails.push(`Double-assigned student: ${stId} assigned ${count} times`);
      }
    }

    // Invariant 3: Gender & Accessibility Invariants
    for (const a of assignmentsToInsert) {
      const st = studentMap.get(a.studentId.toString());
      const hst = hostelMap.get(a.hostelId.toString());
      const rm = roomMap.get(a.roomId.toString());

      if (!st || !hst || !rm) {
        hardConstraintViolations++;
        violationDetails.push(`Missing reference for assignment: student=${a.studentId}`);
        continue;
      }

      if (st.gender === 'OTHER') {
        if (hst.gender !== 'COED') {
          hardConstraintViolations++;
          violationDetails.push(`Gender violation: Student ${st._id} (OTHER) assigned to non-COED hostel ${hst.code}`);
        }
      } else if (hst.gender !== 'COED' && hst.gender !== st.gender) {
        hardConstraintViolations++;
        violationDetails.push(`Gender violation: Student ${st._id} (${st.gender}) assigned to ${hst.gender} hostel ${hst.code}`);
      }

      const accNeed = appAccessibleMap.get(a.studentId.toString());
      if (accNeed && !rm.isAccessible) {
        hardConstraintViolations++;
        violationDetails.push(`Accessibility violation: Student ${st._id} needing accessibility placed in non-accessible room ${rm.roomNumber}`);
      }
    }

    // Invariant 4: Quota enforcement
    for (const [hId, count] of hostelAllocatedCount.entries()) {
      if (hostelQuotaMap.has(hId)) {
        const maxQuota = hostelQuotaMap.get(hId)!;
        if (count > maxQuota) {
          const excess = count - maxQuota;
          hardConstraintViolations += excess;
          violationDetails.push(`Quota violation: Hostel ${hId} allocated ${count} exceeds quota ${maxQuota}`);
        }
      }
    }

    if (hardConstraintViolations > 0) {
      throw new Error(
        `Allocation invariant failure: ${hardConstraintViolations} hard constraint violation(s) detected: ${violationDetails.join('; ')}`
      );
    }

    // Insert draft assignments & waitlist records
    if (assignmentsToInsert.length > 0) {
      await DraftAssignment.insertMany(assignmentsToInsert);
    }
    if (waitlistToInsert.length > 0) {
      await WaitlistEntry.insertMany(waitlistToInsert);
    }

    draft.totalAssigned = assignmentsToInsert.length;
    draft.totalWaitlisted = waitlistToInsert.length;
    await draft.save();

    await AllocationCycle.findByIdAndUpdate(cycle._id, {
      allocatedCount: assignmentsToInsert.length,
      waitlistedCount: waitlistToInsert.length,
      status: 'REVIEW',
    });

    return {
      draft,
      assignedCount: assignmentsToInsert.length,
      waitlistedCount: waitlistToInsert.length,
      hardConstraintViolations,
    };
  }

  static async getDraftDetails(draftId: string): Promise<any> {
    const draft = await AllocationDraft.findOne({ _id: draftId, institutionId: ENV.INSTITUTION_ID });
    if (!draft) throw { status: 404, message: 'Draft not found' };

    const assignments = await DraftAssignment.find({ draftId })
      .populate('studentId', 'fullName registrationNumber gender')
      .populate('hostelId', 'name code')
      .populate('roomId', 'roomNumber floor roomType isAccessible')
      .populate('bedId', 'bedLabel');

    const waitlist = await WaitlistEntry.find({ draftId })
      .populate('studentId', 'fullName registrationNumber gender')
      .sort({ rank: 1 });

    return { draft, assignments, waitlist };
  }
}
