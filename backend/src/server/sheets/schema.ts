export const REQUIRED_SHEETS = [
  "Patients",
  "Encounters",
  "Departments",
  "Medication_Master",
  "Medication_History",
  "Medication_Sources",
  "Medication_Verifications",
  "Medication_Orders",
  "Reconciliation",
  "Transmissions",
  "Users",
  "Audit_Logs",
  "Import_Batches",
] as const;

export const APPROVED_EXTRA_SHEETS = ["Sessions", "Backup_History"] as const;

export const ALL_SHEETS = [...REQUIRED_SHEETS, ...APPROVED_EXTRA_SHEETS] as const;

export type SheetName = (typeof ALL_SHEETS)[number];

export const SHEET_CREATE_ORDER: SheetName[] = [
  "Departments",
  "Users",
  "Patients",
  "Encounters",
  "Medication_Master",
  "Medication_Sources",
  "Medication_History",
  "Medication_Verifications",
  "Medication_Orders",
  "Reconciliation",
  "Transmissions",
  "Audit_Logs",
  "Import_Batches",
  "Sessions",
  "Backup_History",
];

/** Required specification columns. Never drop these. */
export const REQUIRED_HEADERS: Record<(typeof REQUIRED_SHEETS)[number], string[]> = {
  Patients: [
    "id",
    "hn",
    "first_name",
    "last_name",
    "date_of_birth",
    "gender",
    "phone",
    "created_at",
    "updated_at",
    "created_by",
    "updated_by",
    "is_active",
  ],
  Encounters: [
    "id",
    "patient_id",
    "encounter_number",
    "encounter_type",
    "admission_date",
    "discharge_date",
    "department_id",
    "ward",
    "diagnosis",
    "encounter_status",
    "created_at",
    "updated_at",
    "created_by",
  ],
  Departments: [
    "id",
    "department_code",
    "department_name",
    "department_type",
    "is_active",
    "created_at",
  ],
  Medication_Master: [
    "id",
    "medication_code",
    "generic_name",
    "brand_name",
    "strength",
    "dosage_form",
    "route",
    "unit",
    "is_active",
    "created_at",
    "updated_at",
  ],
  Medication_History: [
    "id",
    "patient_id",
    "encounter_id",
    "medication_master_id",
    "medication_name",
    "generic_name",
    "brand_name",
    "strength",
    "dosage_form",
    "dose",
    "dose_unit",
    "route",
    "frequency",
    "frequency_details",
    "start_date",
    "stop_date",
    "medication_status",
    "indication",
    "source_id",
    "source_description",
    "information_provider",
    "information_date",
    "verification_status",
    "remarks",
    "created_at",
    "updated_at",
    "created_by",
    "updated_by",
    "version",
    "is_deleted",
  ],
  Medication_Sources: ["id", "source_name", "source_type", "description", "is_active"],
  Medication_Verifications: [
    "id",
    "medication_history_id",
    "verification_status",
    "verification_method",
    "information_source",
    "information_provider",
    "verified_by",
    "verified_at",
    "verification_notes",
    "created_at",
  ],
  Medication_Orders: [
    "id",
    "encounter_id",
    "medication_master_id",
    "medication_name",
    "strength",
    "dosage_form",
    "dose",
    "dose_unit",
    "route",
    "frequency",
    "order_status",
    "order_date",
    "ordered_by",
    "created_at",
    "updated_at",
  ],
  Reconciliation: [
    "id",
    "encounter_id",
    "medication_history_id",
    "medication_order_id",
    "reconciliation_status",
    "discrepancy_type",
    "clinical_significance",
    "clinical_decision",
    "clinical_rationale",
    "action_taken",
    "reconciled_by",
    "reconciled_at",
    "reviewed_by",
    "reviewed_at",
    "remarks",
    "created_at",
    "updated_at",
  ],
  Transmissions: [
    "id",
    "encounter_id",
    "sending_facility",
    "receiving_facility",
    "transmission_date",
    "transmission_method",
    "medication_summary",
    "transmitted_by",
    "received_by",
    "transmission_status",
    "acknowledgment_date",
    "remarks",
    "created_at",
  ],
  Users: [
    "id",
    "username",
    "password_hash",
    "full_name",
    "email",
    "department_id",
    "role",
    "is_active",
    "created_at",
    "updated_at",
    "last_login",
  ],
  Audit_Logs: [
    "id",
    "user_id",
    "action",
    "entity_type",
    "entity_id",
    "old_values",
    "new_values",
    "created_at",
  ],
  Import_Batches: [
    "id",
    "file_name",
    "import_date",
    "imported_by",
    "total_rows",
    "successful_rows",
    "failed_rows",
    "duplicate_rows",
    "import_status",
    "error_report",
    "created_at",
  ],
};

const VERSIONED_SHEETS = new Set<SheetName>([
  "Patients",
  "Encounters",
  "Departments",
  "Medication_Master",
  "Medication_History",
  "Medication_Sources",
  "Medication_Orders",
  "Reconciliation",
  "Transmissions",
  "Users",
  "Import_Batches",
]);

export const SHEET_HEADERS: Record<SheetName, string[]> = {
  Patients: [...REQUIRED_HEADERS.Patients, "version"],
  Encounters: [...REQUIRED_HEADERS.Encounters, "version"],
  Departments: [...REQUIRED_HEADERS.Departments, "version"],
  Medication_Master: [...REQUIRED_HEADERS.Medication_Master, "version"],
  Medication_History: [...REQUIRED_HEADERS.Medication_History],
  Medication_Sources: [...REQUIRED_HEADERS.Medication_Sources, "version"],
  Medication_Verifications: [...REQUIRED_HEADERS.Medication_Verifications],
  Medication_Orders: [...REQUIRED_HEADERS.Medication_Orders, "version"],
  Reconciliation: [...REQUIRED_HEADERS.Reconciliation, "version"],
  Transmissions: [...REQUIRED_HEADERS.Transmissions, "version"],
  Users: [...REQUIRED_HEADERS.Users, "version"],
  Audit_Logs: [...REQUIRED_HEADERS.Audit_Logs],
  Import_Batches: [...REQUIRED_HEADERS.Import_Batches, "version"],
  Sessions: [
    "id",
    "user_id",
    "created_at",
    "expires_at",
    "last_seen_at",
    "revoked_at",
    "ip_hash",
    "user_agent_hash",
  ],
  Backup_History: [
    "id",
    "started_at",
    "finished_at",
    "trigger",
    "status",
    "drive_file_id",
    "spreadsheet_revision",
    "sheet_row_counts",
    "checksum",
    "error_message",
    "initiated_by",
    "created_at",
  ],
};

export const APPEND_ONLY_SHEETS = new Set<SheetName>([
  "Audit_Logs",
  "Medication_Verifications",
]);

export const SOFT_DELETE_IS_DELETED = new Set<SheetName>(["Medication_History"]);

export const SOFT_DELETE_IS_ACTIVE = new Set<SheetName>([
  "Patients",
  "Departments",
  "Medication_Master",
  "Medication_Sources",
  "Users",
]);

export function sheetHasVersion(sheetName: SheetName): boolean {
  return VERSIONED_SHEETS.has(sheetName);
}

export function isSheetName(value: string): value is SheetName {
  return (ALL_SHEETS as readonly string[]).includes(value);
}

export const UUID_FIELDS: Partial<Record<SheetName, string[]>> = {
  Patients: ["id", "created_by", "updated_by"],
  Encounters: ["id", "patient_id", "department_id", "created_by"],
  Departments: ["id"],
  Medication_Master: ["id"],
  Medication_History: [
    "id",
    "patient_id",
    "encounter_id",
    "medication_master_id",
    "source_id",
    "created_by",
    "updated_by",
  ],
  Medication_Sources: ["id"],
  Medication_Verifications: ["id", "medication_history_id", "verified_by"],
  Medication_Orders: ["id", "encounter_id", "medication_master_id"],
  Reconciliation: [
    "id",
    "encounter_id",
    "medication_history_id",
    "medication_order_id",
    "reconciled_by",
    "reviewed_by",
  ],
  Transmissions: ["id", "encounter_id", "transmitted_by"],
  Users: ["id", "department_id"],
  Audit_Logs: ["id"],
  Import_Batches: ["id", "imported_by"],
  Sessions: ["id", "user_id"],
  Backup_History: ["id", "initiated_by"],
};

export const BOOLEAN_FIELDS: Partial<Record<SheetName, string[]>> = {
  Patients: ["is_active"],
  Departments: ["is_active"],
  Medication_Master: ["is_active"],
  Medication_History: ["is_deleted"],
  Medication_Sources: ["is_active"],
  Users: ["is_active"],
};

export const DATETIME_FIELDS: Partial<Record<SheetName, string[]>> = {
  Patients: ["created_at", "updated_at"],
  Encounters: ["created_at", "updated_at"],
  Departments: ["created_at"],
  Medication_Master: ["created_at", "updated_at"],
  Medication_History: ["created_at", "updated_at"],
  Medication_Verifications: ["verified_at", "created_at"],
  Medication_Orders: ["created_at", "updated_at"],
  Reconciliation: ["reconciled_at", "reviewed_at", "created_at", "updated_at"],
  Transmissions: ["transmission_date", "acknowledgment_date", "created_at"],
  Users: ["created_at", "updated_at", "last_login"],
  Audit_Logs: ["created_at"],
  Import_Batches: ["import_date", "created_at"],
  Sessions: ["created_at", "expires_at", "last_seen_at", "revoked_at"],
  Backup_History: ["started_at", "finished_at", "created_at"],
};

export const DATE_FIELDS: Partial<Record<SheetName, string[]>> = {
  Patients: ["date_of_birth"],
  Encounters: ["admission_date", "discharge_date"],
  Medication_History: ["start_date", "stop_date", "information_date"],
  Medication_Orders: ["order_date"],
};

export const INTEGER_FIELDS: Partial<Record<SheetName, string[]>> = {
  Patients: ["version"],
  Encounters: ["version"],
  Departments: ["version"],
  Medication_Master: ["version"],
  Medication_History: ["version"],
  Medication_Sources: ["version"],
  Medication_Orders: ["version"],
  Reconciliation: ["version"],
  Transmissions: ["version"],
  Users: ["version"],
  Import_Batches: [
    "total_rows",
    "successful_rows",
    "failed_rows",
    "duplicate_rows",
    "version",
  ],
};

export const ENUM_FIELDS: Partial<Record<SheetName, Record<string, string[]>>> = {
  Patients: {
    gender: ["Male", "Female", "Other", "Unknown"],
  },
  Encounters: {
    encounter_type: ["OPD", "IPD", "ER", "Other"],
    encounter_status: ["Planned", "Active", "Discharged", "Cancelled"],
  },
  Users: {
    role: ["Administrator", "Pharmacist", "Physician", "Nurse", "Viewer"],
  },
  Medication_History: {
    medication_status: ["Currently Taking", "Discontinued", "Not Taking", "Unknown"],
    verification_status: [
      "Unverified",
      "Pending Verification",
      "Verified",
      "Unable to Verify",
    ],
  },
  Transmissions: {
    transmission_status: ["Draft", "Sent", "Received", "Acknowledged", "Failed"],
  },
  Backup_History: {
    trigger: ["scheduled", "manual"],
    status: ["Running", "Succeeded", "Failed"],
  },
};

export const REQUIRED_ON_WRITE: Partial<Record<SheetName, string[]>> = {
  Patients: ["hn", "first_name", "last_name", "date_of_birth", "gender"],
  Encounters: [
    "patient_id",
    "encounter_number",
    "encounter_type",
    "admission_date",
    "department_id",
    "encounter_status",
  ],
  Departments: ["department_code", "department_name", "department_type"],
  Medication_Master: ["medication_code", "generic_name"],
  Medication_History: ["patient_id", "medication_name", "verification_status"],
  Medication_Sources: ["source_name", "source_type"],
  Medication_Verifications: [
    "medication_history_id",
    "verification_status",
    "verification_method",
    "verified_by",
    "verified_at",
  ],
  Medication_Orders: ["encounter_id", "medication_name", "order_status", "order_date"],
  Reconciliation: ["encounter_id", "reconciliation_status"],
  Transmissions: [
    "encounter_id",
    "sending_facility",
    "receiving_facility",
    "transmission_method",
    "medication_summary",
    "transmission_status",
  ],
  Users: ["username", "password_hash", "full_name", "email", "role"],
  Audit_Logs: ["user_id", "action", "entity_type"],
  Import_Batches: [
    "file_name",
    "import_date",
    "imported_by",
    "total_rows",
    "successful_rows",
    "failed_rows",
    "duplicate_rows",
    "import_status",
  ],
  Sessions: ["user_id", "expires_at", "last_seen_at"],
  Backup_History: ["started_at", "trigger", "status"],
};

export interface ForeignKeyRule {
  field: string;
  parentSheet: SheetName;
  required: boolean;
}

export const FOREIGN_KEYS: Partial<Record<SheetName, ForeignKeyRule[]>> = {
  Users: [{ field: "department_id", parentSheet: "Departments", required: false }],
  Encounters: [
    { field: "patient_id", parentSheet: "Patients", required: true },
    { field: "department_id", parentSheet: "Departments", required: true },
    { field: "created_by", parentSheet: "Users", required: true },
  ],
  Patients: [
    { field: "created_by", parentSheet: "Users", required: true },
    { field: "updated_by", parentSheet: "Users", required: true },
  ],
  Medication_History: [
    { field: "patient_id", parentSheet: "Patients", required: true },
    { field: "encounter_id", parentSheet: "Encounters", required: false },
    { field: "medication_master_id", parentSheet: "Medication_Master", required: false },
    { field: "source_id", parentSheet: "Medication_Sources", required: false },
    { field: "created_by", parentSheet: "Users", required: true },
    { field: "updated_by", parentSheet: "Users", required: true },
  ],
  Medication_Verifications: [
    { field: "medication_history_id", parentSheet: "Medication_History", required: true },
    { field: "verified_by", parentSheet: "Users", required: true },
  ],
  Medication_Orders: [
    { field: "encounter_id", parentSheet: "Encounters", required: true },
    { field: "medication_master_id", parentSheet: "Medication_Master", required: false },
  ],
  Reconciliation: [
    { field: "encounter_id", parentSheet: "Encounters", required: true },
    { field: "medication_history_id", parentSheet: "Medication_History", required: false },
    { field: "medication_order_id", parentSheet: "Medication_Orders", required: false },
    { field: "reconciled_by", parentSheet: "Users", required: false },
    { field: "reviewed_by", parentSheet: "Users", required: false },
  ],
  Transmissions: [
    { field: "encounter_id", parentSheet: "Encounters", required: true },
    { field: "transmitted_by", parentSheet: "Users", required: false },
  ],
  Audit_Logs: [{ field: "user_id", parentSheet: "Users", required: false }],
  Import_Batches: [{ field: "imported_by", parentSheet: "Users", required: true }],
  Sessions: [{ field: "user_id", parentSheet: "Users", required: true }],
  Backup_History: [{ field: "initiated_by", parentSheet: "Users", required: false }],
};

export const UNIQUE_ACTIVE_KEYS: Partial<
  Record<SheetName, { field: string; activeField?: string; activeValue?: string }[]>
> = {
  Patients: [{ field: "hn" }],
  Users: [{ field: "username" }, { field: "email" }],
  Departments: [{ field: "department_code", activeField: "is_active", activeValue: "TRUE" }],
  Medication_Master: [
    { field: "medication_code", activeField: "is_active", activeValue: "TRUE" },
  ],
  Medication_Sources: [{ field: "source_name", activeField: "is_active", activeValue: "TRUE" }],
  Encounters: [{ field: "encounter_number" }],
};
