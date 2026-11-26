import { AgencySettingsEntity } from "@/types/admin";
import { DEFAULT_AGENCY_SETTINGS } from "./master-data-fixtures";

let currentSettings: AgencySettingsEntity = { ...DEFAULT_AGENCY_SETTINGS };

export async function getAgencySettings(): Promise<AgencySettingsEntity> {
  return currentSettings;
}

export async function updateAgencySettings(
  input: Partial<AgencySettingsEntity>
): Promise<AgencySettingsEntity> {
  currentSettings = {
    ...currentSettings,
    ...input,
  };

  return currentSettings;
}
