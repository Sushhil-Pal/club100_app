import {
  apiGet,
  apiPost,
  apiPostForm,
} from "./api";

export type TrainerMemberSummary = {
  id: string;
  fullName: string;
  mobile: string | null;
  email: string | null;
  gender: string | null;
  dateOfBirth: string | null;
  onboardingStatus: string;
};

type TrainerMembersResponse = {
  members: TrainerMemberSummary[];
};

export async function getTrainerMembers(
  search: string
): Promise<TrainerMemberSummary[]> {
  const normalizedSearch =
    search.trim();

  if (normalizedSearch.length < 2) {
    return [];
  }

  const params =
    new URLSearchParams();

  params.set(
    "search",
    normalizedSearch
  );

  const result =
    await apiGet<TrainerMembersResponse>(
      `/api/method/club100_core.api.trainer.members?${params.toString()}`
    );

  return result.members;
}

export type TrainerMemberDetail = {
  member: {
    id: string;
    fullName: string;
    mobile: string | null;
    email: string | null;
    gender: string | null;
    dateOfBirth: string | null;
    joiningDate: string | null;
    onboardingStatus: string;
  };

  latestAssessment: {
    id: string;
    type: string;
    date: string;
    fitnessScore: number | null;
    fitnessLevel: string | null;
    scoreChange: number | null;
  } | null;

  assessmentCount: number;

  assessmentHistory: {
    id: string;
    type: string;
    date: string;
    fitnessScore: number | null;
    fitnessLevel: string | null;
    scoreChange: number | null;
  }[];

  draftAssessment: {
    id: string;
    type: string;
    date: string;
    modified: string;
  } | null;
};

export async function getTrainerMemberDetail(
  memberId: string
): Promise<TrainerMemberDetail> {
  const params =
    new URLSearchParams();

  params.set(
    "member_id",
    memberId
  );

  return apiGet<TrainerMemberDetail>(
    `/api/method/club100_core.api.trainer.member_detail?${params.toString()}`
  );
}

export type StartAssessmentResponse = {
  assessment: {
    id: string;
    member: string;
    status: string;
    assessmentType: string;
    assessmentDate: string;
    template: string;
  };

  resumed: boolean;
};

export async function startTrainerAssessment(
  memberId: string
): Promise<StartAssessmentResponse> {
  return apiPost<StartAssessmentResponse>(
    "/api/method/club100_core.api.trainer.start_assessment",
    {
      member_id: memberId,
      delivery_mode: "Offline",
    }
  );
}

export type TrainerAssessmentInput = {
  rowId: string;
  input: string;
  inputName: string;
  inputCode: string | null;
  category: string;
  resultType: string;
  unit: string | null;
  required: boolean;

  value: number | null;
  hasValue: boolean;
  textValue: string | null;
  notes: string | null;

  options: string | null;
  description: string | null;
  instructions: string | null;
};

export type TrainerAssessmentDetail = {
  assessment: {
    id: string;

    member: {
      id: string;
      fullName: string;
      gender: string | null;
      dateOfBirth: string | null;
    };

    assessmentType: string;
    assessmentDate: string;
    deliveryMode: string;
    status: string;
    template: string;
    modified: string;

    inputs: TrainerAssessmentInput[];
  };
};

export async function getTrainerAssessment(
  assessmentId: string
): Promise<TrainerAssessmentDetail> {
  const params =
    new URLSearchParams();

  params.set(
    "assessment_id",
    assessmentId
  );

  return apiGet<TrainerAssessmentDetail>(
    `/api/method/club100_core.api.trainer.assessment_detail?${params.toString()}`
  );
}

export type SaveTrainerAssessmentInput = {
  rowId: string;
  value: number | null;
  textValue: string | null;
};

export type SaveTrainerAssessmentResponse = {
  success: boolean;

  assessment: {
    id: string;
    status: string;
    fitnessScore: number | null;
    fitnessLevel: string | null;
  };
};

export async function saveTrainerAssessment(
  assessmentId: string,
  inputs: SaveTrainerAssessmentInput[],
  status: "Draft" | "Completed",
  expectedModified?: string
): Promise<SaveTrainerAssessmentResponse> {
  return apiPost<SaveTrainerAssessmentResponse>(
    "/api/method/club100_core.api.trainer.save_assessment",
    {
      assessment_id: assessmentId,
      inputs,
      status,
      expected_modified: expectedModified,
    }
  );
}

export type TrainerAssessmentResult = {
  assessment: {
    id: string;

    member: {
      id: string;
      fullName: string;
      gender: string | null;
      dateOfBirth: string | null;
    };

    assessmentType: string;
    assessmentDate: string;
    deliveryMode: string;
    status: string;

    fitnessScore: number | null;
    fitnessLevel: string | null;

    categories: {
      category: string;
      score: number | null;
      weight: number | null;
      metricsScored: number;
    }[];

    metrics: {
      metric: string;
      metricName: string;
      category: string;

      value: number | null;
      textValue: string | null;
      unit: string | null;

      score: number | null;
      rating: string | null;

      required: boolean;
      includeInScore: boolean;

      weight: number | null;
      notes: string | null;
    }[];

    previousAssessment: {
      id: string;

      assessmentType: string;
      assessmentDate: string;

      fitnessScore: number | null;
      fitnessLevel: string | null;

      categories: {
        category: string;
        score: number | null;
      }[];

      metrics: {
        metric: string;
        metricName: string;
        category: string;

        value: number | null;
        textValue: string | null;
        unit: string | null;

        score: number | null;
        rating: string | null;

        includeInScore: boolean;
      }[];
    } | null;
  };
};

export async function getTrainerAssessmentResult(
  assessmentId: string
): Promise<TrainerAssessmentResult> {
  const params =
    new URLSearchParams();

  params.set(
    "assessment_id",
    assessmentId
  );

  return apiGet<TrainerAssessmentResult>(
    `/api/method/club100_core.api.trainer.assessment_result?${params.toString()}`
  );
}


export type TrainerAssessmentSummary = {
  id: string;

  member: {
    id: string;
    fullName: string;
    mobile: string | null;
  };

  assessmentType: string;
  assessmentDate: string;
  deliveryMode: string;
  status: string;

  fitnessScore: number | null;
  fitnessLevel: string | null;
};

type TrainerAssessmentsResponse = {
  assessments:
    TrainerAssessmentSummary[];
};

export async function getTrainerAssessments(
  search = "",
  status = ""
): Promise<
  TrainerAssessmentSummary[]
> {
  const params =
    new URLSearchParams();

  if (search.trim()) {
    params.set(
      "search",
      search.trim()
    );
  }

  if (status) {
    params.set(
      "status",
      status
    );
  }

  const result =
    await apiGet<
      TrainerAssessmentsResponse
    >(
      `/api/method/club100_core.api.trainer.assessments?${params.toString()}`
    );

  return result.assessments;
}

export type TrainerSessionSummary = {
  sessionTitle?: string | null;
  id: string;

  cohort: {
    id: string;
    name: string;
  };

  program: {
    id: string;
    name: string;
  };

  sessionDate: string;
  startTime: string | null;
  endTime: string | null;

  deliveryMode: string;
  status: string;

  meetingProvider: string | null;
  meetingUrl: string | null;

  attendanceSynced: boolean;
};

type TrainerSessionsResponse = {
  sessions: TrainerSessionSummary[];
};

export async function getTrainerSessions(
  status = ""
): Promise<TrainerSessionSummary[]> {
  const params =
    new URLSearchParams();

  if (status) {
    params.set(
      "status",
      status
    );
  }

  const result =
    await apiGet<
      TrainerSessionsResponse
    >(
      `/api/method/club100_core.api.trainer.sessions?${params.toString()}`
    );

  return result.sessions;
}

export type TrainerSessionDetail = {
  session: {
    id: string;

    cohort: {
      id: string;
      name: string;
    };

    program: {
      id: string;
      name: string;
    };

    sessionDate: string;
    startTime: string | null;
    endTime: string | null;

    deliveryMode: string;
    status: string;

    meetingProvider: string | null;
    meetingUrl: string | null;

    notes: string | null;
    sessionTitle?: string | null;
    workoutFormat: string | null;
    itemsToBringOverride: string | null;
    additionalInstructions: string | null;
    preparation: {
      format: string | null;
      description: string | null;
      itemsToBring: string[];
      preparationInstructions: string | null;
      additionalInstructions: string | null;
      hasOverride: boolean;
    };

    attendanceSynced: boolean;

    participants: {
      enrollmentId: string;

      member: {
        id: string;
        fullName: string;
        mobile: string | null;
        email: string | null;
      };

      attendance: {
        id: string;
        status: string;
        mode: string;
        source: string;
        minutesAttended: number | null;
        notes: string | null;
      } | null;
    }[];
  };
};

export async function getTrainerSessionDetail(
  sessionId: string
): Promise<TrainerSessionDetail> {
  const params =
    new URLSearchParams();

  params.set(
    "session_id",
    sessionId
  );

  return apiGet<TrainerSessionDetail>(
    `/api/method/club100_core.api.trainer.session_detail?${params.toString()}`
  );
}

export type SaveSessionAttendanceInput = {
  memberId: string;
  status:
    | "Present"
    | "Partial"
    | "Absent";

  notes?: string;
};

export async function saveTrainerSessionAttendance(
  sessionId: string,
  attendance: SaveSessionAttendanceInput[]
): Promise<{
  success: boolean;
  saved: number;
}> {
  return apiPost(
    "/api/method/club100_core.api.trainer.save_session_attendance",
    {
      session_id:
        sessionId,

      attendance,
    }
  );
}

export async function completeTrainerSession(
  sessionId: string
): Promise<{
  success: boolean;

  session: {
    id: string;
    status: string;
  };
}> {
  return apiPost(
    "/api/method/club100_core.api.trainer.complete_session",
    {
      session_id:
        sessionId,
    }
  );
}

export type TrainerTodayData = {
  date: string;

  summary: {
    sessions: number;
    scheduled: number;
    live: number;
    completed: number;
    draftAssessments: number;
  };

  sessions: {
    id: string;

    cohort: {
      id: string;
      name: string;
    };

    program: {
      id: string;
      name: string;
    };

    sessionDate: string;
    startTime: string | null;
    endTime: string | null;

    deliveryMode: string;
    status: string;

    meetingProvider: string | null;
    meetingUrl: string | null;
  }[];

  draftAssessments: {
    id: string;

    assessmentType: string;
    assessmentDate: string | null;
    modified: string;

    member: {
      id: string;
      fullName: string;
      mobile: string | null;
    };
  }[];
};

export async function getTrainerToday(): Promise<TrainerTodayData> {
  return apiGet<TrainerTodayData>(
    "/api/method/club100_core.api.trainer.today"
  );
}

export type TrainerProfile = {
  id: string;

  trainerName: string;

  email: string | null;
  mobile: string | null;

  trainerType: string | null;
  status: string;

  photo: string | null;
  bio: string | null;
  certifications: string | null;

  location: string | null;

  onlineEligible: boolean;
  offlineEligible: boolean;

  maxOnlineCohortSize: number | null;

  employee: string | null;
  user: string | null;
};

type TrainerProfileResponse = {
  trainer: TrainerProfile;
};

export async function getTrainerProfile(): Promise<TrainerProfile> {
  const result =
    await apiGet<TrainerProfileResponse>(
      "/api/method/club100_core.api.trainer.profile"
    );

  return result.trainer;
}

export type UpdateTrainerProfileInput = {
  mobile: string;
  email: string;
  bio: string;
  certifications: string;
  location: string;
};

export type UpdateTrainerProfileResponse = {
  success: boolean;
  trainer: TrainerProfile;
};

export async function updateTrainerProfile(
  input: UpdateTrainerProfileInput
): Promise<UpdateTrainerProfileResponse> {
  return apiPost<UpdateTrainerProfileResponse>(
    "/api/method/club100_core.api.trainer.update_profile",
    {
      mobile:
        input.mobile,

      email:
        input.email,

      bio:
        input.bio,

      certifications:
        input.certifications,

      location:
        input.location,
    }
  );
}

export type UploadTrainerProfilePhotoResponse = {
  success: boolean;
  photo: string;
};

export async function uploadTrainerProfilePhoto(
  file: File
): Promise<UploadTrainerProfilePhotoResponse> {
  const formData =
    new FormData();

  formData.append(
    "file",
    file
  );

  return apiPostForm<UploadTrainerProfilePhotoResponse>(
    "/api/method/club100_core.api.trainer.upload_profile_photo",
    formData
  );
}

export type TrainerSessionStatusResponse = {
  success: boolean;

  session: {
    id: string;
    status: string;
  };
};

export async function startTrainerSession(
  sessionId: string
): Promise<TrainerSessionStatusResponse> {
  return apiPost<TrainerSessionStatusResponse>(
    "/api/method/club100_core.api.trainer.start_session",
    {
      session_id:
        sessionId,
    }
  );
}

export async function cancelTrainerSession(
  sessionId: string
): Promise<TrainerSessionStatusResponse> {
  return apiPost<TrainerSessionStatusResponse>(
    "/api/method/club100_core.api.trainer.cancel_session",
    {
      session_id:
        sessionId,
    }
  );
}

export function updateTrainerSessionPreparation(
  sessionId: string,
  payload: {workout_format?: string; guided_session_title?: string; items_to_bring_override: string; additional_instructions: string}
): Promise<{success: boolean}> {
  return apiPost("/api/method/club100_core.api.trainer.update_session_preparation", {
    session_id: sessionId, ...payload,
  });
}

// Society curriculum prescriptions are read-only; the scheduled workout format
// remains editable through the existing trainer preparation workflow.
export type TrainerSocietyPrescription = {
  sessionId: string;
  cohort: string;
  curriculum: string;
  curriculumStatus: string;
  cycleNumber: number;
  weekNumber: number;
  sessionNumber: number;
  format: string;
  curriculumFormat: string;
  actualFormat: string;
  formatOverridden: boolean;
  overrideReason: string;
  prescriptionAvailable: boolean;
  title?: string;
  objective?: string;
  warmUp?: string;
  mainBlockA?: string;
  mainBlockB?: string;
  finisher?: string;
  cooldown?: string;
  duration?: string;
  core?: string;
  strong?: string;
  performance?: string;
  trainerCues?: string;
};

export function getTrainerSocietyPrescription(sessionId: string): Promise<TrainerSocietyPrescription> {
  return apiGet<TrainerSocietyPrescription>(
    `/api/method/club100_core.curriculum.society_session_api.trainer_society_session_prescription?session_id=${encodeURIComponent(sessionId)}`
  );
}
