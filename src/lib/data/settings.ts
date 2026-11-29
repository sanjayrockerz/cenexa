import { AgencySettingsEntity } from "@/types/admin";
import { getDb, saveDb } from "./db";
import { recordAudit } from "./audit";

export async function getAgencySettings(): Promise<AgencySettingsEntity> {
  const db = getDb();
  return db.settings;
}

export async function updateAgencySettings(
  input: Partial<AgencySettingsEntity>,
  actorEmail = "admin@cenexa.com"
): Promise<AgencySettingsEntity> {
  const db = getDb();
  db.settings = {
    ...db.settings,
    ...input,
  };
  saveDb(db);

  await recordAudit({
    action: "UPDATE_AGENCY_SETTINGS",
    entityType: "SETTINGS",
    metadata: {
      updatedFields: Object.keys(input),
      companyName: db.settings.companyName,
    },
  });

  return db.settings;
}
