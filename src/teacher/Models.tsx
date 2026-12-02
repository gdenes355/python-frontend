export type ClassModel = {
  name: string;
  active?: boolean;
  books?: Array<string>;
  join_code?: string;
  disabled_books?: Array<string>;
  students: Array<string>;
};

export type ChallengeResultComplexModel = {
  correct: boolean;
  "wrong-code"?: string;
  "wrong-date"?: string;
  "correct-code"?: string;
  "correct-date"?: string;
  id?: string;
  student?: string;
  title?: string;
  name?: string;
  comment?: string;
  /** marks awarded (server v1.0+) */
  marks?: number;
  /** teacher who last marked it (server v1.0+) */
  "marked-by"?: string;
  /** when it was last marked (server v1.0+) */
  "marked-date"?: string;
  /** maximum marks for the challenge, from the book (not stored in the results) */
  marksMax?: number;
  ai_help?: boolean;
};

/** One entry of a marking audit log (GET .../markings, server v1.0+) */
export type MarkingVersionModel = {
  marks: number;
  comment: string;
  /** null if the student had not submitted anything when marked */
  code: string | null;
  code_date: string | null;
  marked_date: string;
  marked_by: string;
};

export type ChallengeResultModel = boolean | ChallengeResultComplexModel;

export type ResultsModel = {
  user: string;
  name: string;
  book: string;
  //results?: Map<string, ChallengeResultModel>;
  // and all the other fields are string keys
};

export type AggregatedResultsModel = {
  student: string;
  passCount?: number;
  results?: ResultsModel;
  challengeIdsAttemptedToday?: Set<string>;
};
