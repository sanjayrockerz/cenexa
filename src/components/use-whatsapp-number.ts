"use client";

import { useEffect, useState } from "react";
import { DEFAULT_WHATSAPP_NUMBER } from "@/lib/whatsapp";
import { getPublicSettings } from "@/lib/public-settings-client";

export function useWhatsAppNumber() {
  const [number, setNumber] = useState(DEFAULT_WHATSAPP_NUMBER);
  useEffect(() => {
    getPublicSettings().then((value) => setNumber(value.whatsappNumber || DEFAULT_WHATSAPP_NUMBER)).catch(() => {});
  }, []);
  return number;
}
