
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "admin_profiles": {
                  Row: {
                    "business_division": Database["public"]['Enums']["business_division_code"],"created_at": string,"email": string,"full_name": string,"id": string,"is_active": boolean,"last_mfa_step_up_at": string | null,"mfa_enabled": boolean,"role": Database["public"]['Enums']["admin_role"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_division"?: Database["public"]['Enums']["business_division_code"],"created_at"?: string,"email": string,"full_name": string,"id": string,"is_active"?: boolean,"last_mfa_step_up_at"?: string | null,"mfa_enabled"?: boolean,"role"?: Database["public"]['Enums']["admin_role"],"updated_at"?: string
                  }
                  Update: {
                    "business_division"?: Database["public"]['Enums']["business_division_code"],"created_at"?: string,"email"?: string,"full_name"?: string,"id"?: string,"is_active"?: boolean,"last_mfa_step_up_at"?: string | null,"mfa_enabled"?: boolean,"role"?: Database["public"]['Enums']["admin_role"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"advance_allocations": {
                  Row: {
                    "actor_email": string | null,"advance_id": string,"allocated_at": string,"amount_paise": number,"id": string,"idempotency_key": string | null,"invoice_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_email"?: string | null,"advance_id": string,"allocated_at"?: string,"amount_paise": number,"id"?: string,"idempotency_key"?: string | null,"invoice_id": string
                  }
                  Update: {
                    "actor_email"?: string | null,"advance_id"?: string,"allocated_at"?: string,"amount_paise"?: number,"id"?: string,"idempotency_key"?: string | null,"invoice_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "advance_allocations_advance_id_fkey"
      columns: ["advance_id"]
isOneToOne: false
      referencedRelation: "advance_orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "advance_allocations_invoice_id_fkey"
      columns: ["invoice_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id"]
    }
                  ]
                },"advance_instalments": {
                  Row: {
                    "advance_id": string,"amount_paise": number,"created_at": string,"due_date": string,"id": string,"instalment_number": number,"paid_date": string | null,"payment_id": string | null,"payment_mode": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "advance_id": string,"amount_paise": number,"created_at"?: string,"due_date": string,"id"?: string,"instalment_number": number,"paid_date"?: string | null,"payment_id"?: string | null,"payment_mode"?: string | null,"status"?: string
                  }
                  Update: {
                    "advance_id"?: string,"amount_paise"?: number,"created_at"?: string,"due_date"?: string,"id"?: string,"instalment_number"?: number,"paid_date"?: string | null,"payment_id"?: string | null,"payment_mode"?: string | null,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "advance_instalments_advance_id_fkey"
      columns: ["advance_id"]
isOneToOne: false
      referencedRelation: "advance_orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "advance_instalments_payment_id_fkey"
      columns: ["payment_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["id"]
    }
                  ]
                },"advance_orders": {
                  Row: {
                    "advance_number": string,"agreement_id": string | null,"document_snapshot": Json | null,"balance_paise": number,"business_division": string,"created_at": string,"customer_id": string,"id": string,"invoice_id": string | null,"next_due_date": string | null,"notes": string | null,"project_id": string | null,"received_paise": number,"schedule_source": string,"status": string,"total_order_value_paise": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "advance_number": string,"agreement_id"?: string | null,"document_snapshot"?: Json | null,"balance_paise": number,"business_division": string,"created_at"?: string,"customer_id": string,"id"?: string,"invoice_id"?: string | null,"next_due_date"?: string | null,"notes"?: string | null,"project_id"?: string | null,"received_paise"?: number,"schedule_source"?: string,"status"?: string,"total_order_value_paise": number,"updated_at"?: string
                  }
                  Update: {
                    "advance_number"?: string,"agreement_id"?: string | null,"document_snapshot"?: Json | null,"balance_paise"?: number,"business_division"?: string,"created_at"?: string,"customer_id"?: string,"id"?: string,"invoice_id"?: string | null,"next_due_date"?: string | null,"notes"?: string | null,"project_id"?: string | null,"received_paise"?: number,"schedule_source"?: string,"status"?: string,"total_order_value_paise"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "advance_orders_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "advance_orders_invoice_id_fkey"
      columns: ["invoice_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id"]
    }
                  ]
                },"agency_settings": {
                  Row: {
                    "account_number": string | null,"address_city": string,"address_country": string,"address_line1": string,"address_pincode": string,"address_state": string,"agency_name": string,"bank_account_holder": string | null,"bank_name": string | null,"billing_email": string,"cin": string | null,"company_name": string | null,"customer_prefix": string,"default_gst_rate": number,"default_payment_terms_days": number,"fiscal_year_start": string,"gst_enabled": boolean,"gstin": string,"id": string,"ifsc_code": string | null,"invoice_prefix": string,"legal_name": string,"logo_path": string | null,"otp_timeout_minutes": number,"overdue_escalation_days": number,"pan": string,"phone": string | null,"popup_alarm_enabled": boolean,"primary_currency": string,"reminder_lead_days": number,"sound_alarm_enabled": boolean,"support_email": string,"updated_at": string,"updated_by": string | null,"upi_id": string | null,"worker_prefix": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_number"?: string | null,"address_city"?: string,"address_country"?: string,"address_line1"?: string,"address_pincode"?: string,"address_state"?: string,"agency_name"?: string,"bank_account_holder"?: string | null,"bank_name"?: string | null,"billing_email"?: string,"cin"?: string | null,"company_name"?: string | null,"customer_prefix"?: string,"default_gst_rate"?: number,"default_payment_terms_days"?: number,"fiscal_year_start"?: string,"gst_enabled"?: boolean,"gstin"?: string,"id"?: string,"ifsc_code"?: string | null,"invoice_prefix"?: string,"legal_name"?: string,"logo_path"?: string | null,"otp_timeout_minutes"?: number,"overdue_escalation_days"?: number,"pan"?: string,"phone"?: string | null,"popup_alarm_enabled"?: boolean,"primary_currency"?: string,"reminder_lead_days"?: number,"sound_alarm_enabled"?: boolean,"support_email"?: string,"updated_at"?: string,"updated_by"?: string | null,"upi_id"?: string | null,"worker_prefix"?: string
                  }
                  Update: {
                    "account_number"?: string | null,"address_city"?: string,"address_country"?: string,"address_line1"?: string,"address_pincode"?: string,"address_state"?: string,"agency_name"?: string,"bank_account_holder"?: string | null,"bank_name"?: string | null,"billing_email"?: string,"cin"?: string | null,"company_name"?: string | null,"customer_prefix"?: string,"default_gst_rate"?: number,"default_payment_terms_days"?: number,"fiscal_year_start"?: string,"gst_enabled"?: boolean,"gstin"?: string,"id"?: string,"ifsc_code"?: string | null,"invoice_prefix"?: string,"legal_name"?: string,"logo_path"?: string | null,"otp_timeout_minutes"?: number,"overdue_escalation_days"?: number,"pan"?: string,"phone"?: string | null,"popup_alarm_enabled"?: boolean,"primary_currency"?: string,"reminder_lead_days"?: number,"sound_alarm_enabled"?: boolean,"support_email"?: string,"updated_at"?: string,"updated_by"?: string | null,"upi_id"?: string | null,"worker_prefix"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "agency_settings_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "admin_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"agreement_charge_components": {
                  Row: {
                    "agreement_version_id": string,"amount_paise": number,"anchor_date": string,"billing_trigger": string,"created_at": string,"currency": string,"description": string,"due_terms_days": number,"end_date": string | null,"frequency": string,"id": string,"milestone_id": string | null,"quantity": number,"service_id": string | null,"start_date": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agreement_version_id": string,"amount_paise": number,"anchor_date": string,"billing_trigger"?: string,"created_at"?: string,"currency"?: string,"description": string,"due_terms_days"?: number,"end_date"?: string | null,"frequency": string,"id"?: string,"milestone_id"?: string | null,"quantity"?: number,"service_id"?: string | null,"start_date": string,"status"?: string
                  }
                  Update: {
                    "agreement_version_id"?: string,"amount_paise"?: number,"anchor_date"?: string,"billing_trigger"?: string,"created_at"?: string,"currency"?: string,"description"?: string,"due_terms_days"?: number,"end_date"?: string | null,"frequency"?: string,"id"?: string,"milestone_id"?: string | null,"quantity"?: number,"service_id"?: string | null,"start_date"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "agreement_charge_components_agreement_version_id_fkey"
      columns: ["agreement_version_id"]
isOneToOne: false
      referencedRelation: "commercial_agreement_versions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "agreement_charge_components_milestone_id_fkey"
      columns: ["milestone_id"]
isOneToOne: false
      referencedRelation: "project_milestones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "agreement_charge_components_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "services"
      referencedColumns: ["id"]
    }
                  ]
                },"agreement_history": {
                  Row: {
                    "actor_admin_id": string | null,"agreement_id": string,"created_at": string,"effective_date": string | null,"event_type": string,"from_status": string | null,"id": string,"metadata": NonNullable<Json>,"to_status": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_admin_id"?: string | null,"agreement_id": string,"created_at"?: string,"effective_date"?: string | null,"event_type": string,"from_status"?: string | null,"id"?: string,"metadata"?: NonNullable<Json>,"to_status"?: string | null
                  }
                  Update: {
                    "actor_admin_id"?: string | null,"agreement_id"?: string,"created_at"?: string,"effective_date"?: string | null,"event_type"?: string,"from_status"?: string | null,"id"?: string,"metadata"?: NonNullable<Json>,"to_status"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "agreement_history_actor_admin_id_fkey"
      columns: ["actor_admin_id"]
isOneToOne: false
      referencedRelation: "admin_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "agreement_history_agreement_id_fkey"
      columns: ["agreement_id"]
isOneToOne: false
      referencedRelation: "commercial_agreements"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_logs": {
                  Row: {
                    "action": string,"actor_email": string,"actor_id": string | null,"created_at": string,"entity_id": string | null,"entity_type": string,"id": string,"ip_address": string | null,"metadata": Json | null,"user_agent": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_email": string,"actor_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type": string,"id"?: string,"ip_address"?: string | null,"metadata"?: Json | null,"user_agent"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_email"?: string,"actor_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type"?: string,"id"?: string,"ip_address"?: string | null,"metadata"?: Json | null,"user_agent"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_logs_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "admin_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"billing_execution_jobs": {
                  Row: {
                    "attempt": number,"created_by_admin_id": string | null,"error_message": string | null,"finished_at": string | null,"id": string,"job_type": string,"schedule_id": string | null,"started_at": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempt"?: number,"created_by_admin_id"?: string | null,"error_message"?: string | null,"finished_at"?: string | null,"id"?: string,"job_type": string,"schedule_id"?: string | null,"started_at"?: string,"status": string
                  }
                  Update: {
                    "attempt"?: number,"created_by_admin_id"?: string | null,"error_message"?: string | null,"finished_at"?: string | null,"id"?: string,"job_type"?: string,"schedule_id"?: string | null,"started_at"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "billing_execution_jobs_created_by_admin_id_fkey"
      columns: ["created_by_admin_id"]
isOneToOne: false
      referencedRelation: "admin_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "billing_execution_jobs_schedule_id_fkey"
      columns: ["schedule_id"]
isOneToOne: false
      referencedRelation: "billing_schedules"
      referencedColumns: ["id"]
    }
                  ]
                },"billing_occurrences": {
                  Row: {
                    "agreement_id": string,"agreement_version_id": string,"amount_paise": number,"component_id": string,"customer_id": string,"due_date": string,"generated_at": string,"id": string,"invoice_id": string | null,"milestone_id": string | null,"schedule_id": string | null,"service_period_end": string,"service_period_start": string,"state": string,"trigger_key": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agreement_id": string,"agreement_version_id": string,"amount_paise": number,"component_id": string,"customer_id": string,"due_date": string,"generated_at"?: string,"id"?: string,"invoice_id"?: string | null,"milestone_id"?: string | null,"schedule_id"?: string | null,"service_period_end": string,"service_period_start": string,"state"?: string,"trigger_key": string
                  }
                  Update: {
                    "agreement_id"?: string,"agreement_version_id"?: string,"amount_paise"?: number,"component_id"?: string,"customer_id"?: string,"due_date"?: string,"generated_at"?: string,"id"?: string,"invoice_id"?: string | null,"milestone_id"?: string | null,"schedule_id"?: string | null,"service_period_end"?: string,"service_period_start"?: string,"state"?: string,"trigger_key"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "billing_occurrences_agreement_id_fkey"
      columns: ["agreement_id"]
isOneToOne: false
      referencedRelation: "commercial_agreements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "billing_occurrences_agreement_version_id_fkey"
      columns: ["agreement_version_id"]
isOneToOne: false
      referencedRelation: "commercial_agreement_versions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "billing_occurrences_component_id_fkey"
      columns: ["component_id"]
isOneToOne: false
      referencedRelation: "agreement_charge_components"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "billing_occurrences_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "billing_occurrences_invoice_id_fkey"
      columns: ["invoice_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "billing_occurrences_milestone_id_fkey"
      columns: ["milestone_id"]
isOneToOne: false
      referencedRelation: "project_milestones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "billing_occurrences_schedule_id_fkey"
      columns: ["schedule_id"]
isOneToOne: false
      referencedRelation: "billing_schedules"
      referencedColumns: ["id"]
    }
                  ]
                },"billing_schedules": {
                  Row: {
                    "agreement_id": string,"anchor_date": string,"component_id": string,"created_at": string,"frequency": string,"id": string,"last_error": string | null,"last_processed_period": string | null,"next_billing_date": string,"status": string,"timezone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agreement_id": string,"anchor_date": string,"component_id": string,"created_at"?: string,"frequency": string,"id"?: string,"last_error"?: string | null,"last_processed_period"?: string | null,"next_billing_date": string,"status"?: string,"timezone"?: string,"updated_at"?: string
                  }
                  Update: {
                    "agreement_id"?: string,"anchor_date"?: string,"component_id"?: string,"created_at"?: string,"frequency"?: string,"id"?: string,"last_error"?: string | null,"last_processed_period"?: string | null,"next_billing_date"?: string,"status"?: string,"timezone"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "billing_schedules_agreement_id_fkey"
      columns: ["agreement_id"]
isOneToOne: false
      referencedRelation: "commercial_agreements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "billing_schedules_component_id_fkey"
      columns: ["component_id"]
isOneToOne: true
      referencedRelation: "agreement_charge_components"
      referencedColumns: ["id"]
    }
                  ]
                },"business_divisions": {
                  Row: {
                    "code": Database["public"]['Enums']["business_division_code"],"created_at": string,"id": string,"is_active": boolean,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": Database["public"]['Enums']["business_division_code"],"created_at"?: string,"id"?: string,"is_active"?: boolean,"name": string
                  }
                  Update: {
                    "code"?: Database["public"]['Enums']["business_division_code"],"created_at"?: string,"id"?: string,"is_active"?: boolean,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"calendar_events": {
                  Row: {
                    "assigned_worker_id": string | null,"created_at": string,"customer_id": string | null,"customer_name": string,"duration_minutes": number,"event_date": string,"event_time": string,"event_type": string,"id": string,"location_or_link": string | null,"notes": string | null,"status": string,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_worker_id"?: string | null,"created_at"?: string,"customer_id"?: string | null,"customer_name": string,"duration_minutes"?: number,"event_date": string,"event_time": string,"event_type": string,"id"?: string,"location_or_link"?: string | null,"notes"?: string | null,"status": string,"title": string
                  }
                  Update: {
                    "assigned_worker_id"?: string | null,"created_at"?: string,"customer_id"?: string | null,"customer_name"?: string,"duration_minutes"?: number,"event_date"?: string,"event_time"?: string,"event_type"?: string,"id"?: string,"location_or_link"?: string | null,"notes"?: string | null,"status"?: string,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "calendar_events_assigned_worker_id_fkey"
      columns: ["assigned_worker_id"]
isOneToOne: false
      referencedRelation: "workers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "calendar_events_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    }
                  ]
                },"client_spend_recoveries": {
                  Row: {
                    "actor_email": string | null,"amount_paise": number,"created_at": string,"id": string,"idempotency_key": string | null,"invoice_id": string | null,"recovery_date": string,"reference_note": string | null,"spend_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_email"?: string | null,"amount_paise": number,"created_at"?: string,"id"?: string,"idempotency_key"?: string | null,"invoice_id"?: string | null,"recovery_date"?: string,"reference_note"?: string | null,"spend_id": string
                  }
                  Update: {
                    "actor_email"?: string | null,"amount_paise"?: number,"created_at"?: string,"id"?: string,"idempotency_key"?: string | null,"invoice_id"?: string | null,"recovery_date"?: string,"reference_note"?: string | null,"spend_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "client_spend_recoveries_invoice_id_fkey"
      columns: ["invoice_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "client_spend_recoveries_spend_id_fkey"
      columns: ["spend_id"]
isOneToOne: false
      referencedRelation: "client_spends"
      referencedColumns: ["id"]
    }
                  ]
                },"client_spends": {
                  Row: {
                    "amount_paise": number,"budget_deposited_paise": number,"created_at": string,"customer_id": string,"customer_name": string,"description": string,"entry_kind": string,"funding_type": string,"id": string,"idempotency_key": string | null,"platform_vendor": string,"project_id": string | null,"project_name": string,"re_billed_invoice_id": string | null,"receipt_path": string | null,"receipt_ref": string | null,"recovered_paise": number,"spend_code": string,"spend_date": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise": number,"budget_deposited_paise"?: number,"created_at"?: string,"customer_id": string,"customer_name": string,"description": string,"entry_kind"?: string,"funding_type": string,"id"?: string,"idempotency_key"?: string | null,"platform_vendor": string,"project_id"?: string | null,"project_name": string,"re_billed_invoice_id"?: string | null,"receipt_path"?: string | null,"receipt_ref"?: string | null,"recovered_paise"?: number,"spend_code": string,"spend_date": string,"status": string
                  }
                  Update: {
                    "amount_paise"?: number,"budget_deposited_paise"?: number,"created_at"?: string,"customer_id"?: string,"customer_name"?: string,"description"?: string,"entry_kind"?: string,"funding_type"?: string,"id"?: string,"idempotency_key"?: string | null,"platform_vendor"?: string,"project_id"?: string | null,"project_name"?: string,"re_billed_invoice_id"?: string | null,"receipt_path"?: string | null,"receipt_ref"?: string | null,"recovered_paise"?: number,"spend_code"?: string,"spend_date"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "client_spends_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "client_spends_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "client_spends_re_billed_invoice_id_fkey"
      columns: ["re_billed_invoice_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id"]
    }
                  ]
                },"commercial_agreement_versions": {
                  Row: {
                    "agreement_id": string,"change_reason": string | null,"created_at": string,"created_by_admin_id": string | null,"effective_from": string,"effective_to": string | null,"id": string,"version_number": number
                  }
                  ComputedFields: never
                  Insert: {
                    "agreement_id": string,"change_reason"?: string | null,"created_at"?: string,"created_by_admin_id"?: string | null,"effective_from": string,"effective_to"?: string | null,"id"?: string,"version_number": number
                  }
                  Update: {
                    "agreement_id"?: string,"change_reason"?: string | null,"created_at"?: string,"created_by_admin_id"?: string | null,"effective_from"?: string,"effective_to"?: string | null,"id"?: string,"version_number"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "commercial_agreement_versions_agreement_id_fkey"
      columns: ["agreement_id"]
isOneToOne: false
      referencedRelation: "commercial_agreements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "commercial_agreement_versions_created_by_admin_id_fkey"
      columns: ["created_by_admin_id"]
isOneToOne: false
      referencedRelation: "admin_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"commercial_agreements": {
                  Row: {
                    "agreement_code": string,"arrangement_type": string,"business_division": Database["public"]['Enums']["business_division_code"],"created_at": string,"created_by_admin_id": string | null,"customer_id": string,"end_date": string | null,"id": string,"name": string,"notes": string | null,"payment_terms_days": number,"project_id": string | null,"renewal_notice_days": number,"renewal_type": string,"responsible_worker_id": string | null,"service_id": string | null,"start_date": string,"status": string,"timezone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agreement_code"?: string,"arrangement_type": string,"business_division": Database["public"]['Enums']["business_division_code"],"created_at"?: string,"created_by_admin_id"?: string | null,"customer_id": string,"end_date"?: string | null,"id"?: string,"name": string,"notes"?: string | null,"payment_terms_days"?: number,"project_id"?: string | null,"renewal_notice_days"?: number,"renewal_type"?: string,"responsible_worker_id"?: string | null,"service_id"?: string | null,"start_date": string,"status"?: string,"timezone"?: string,"updated_at"?: string
                  }
                  Update: {
                    "agreement_code"?: string,"arrangement_type"?: string,"business_division"?: Database["public"]['Enums']["business_division_code"],"created_at"?: string,"created_by_admin_id"?: string | null,"customer_id"?: string,"end_date"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"payment_terms_days"?: number,"project_id"?: string | null,"renewal_notice_days"?: number,"renewal_type"?: string,"responsible_worker_id"?: string | null,"service_id"?: string | null,"start_date"?: string,"status"?: string,"timezone"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "commercial_agreements_created_by_admin_id_fkey"
      columns: ["created_by_admin_id"]
isOneToOne: false
      referencedRelation: "admin_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "commercial_agreements_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "commercial_agreements_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "commercial_agreements_responsible_worker_id_fkey"
      columns: ["responsible_worker_id"]
isOneToOne: false
      referencedRelation: "workers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "commercial_agreements_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "services"
      referencedColumns: ["id"]
    }
                  ]
                },"company_expenses": {
                  Row: {
                    "amount_paise": number,"bill_url": string | null,"business_division": string,"category": string,"created_at": string,"customer_id": string | null,"expense_date": string,"expense_number": string,"id": string,"idempotency_key": string | null,"is_recurring": boolean,"notes": string | null,"paid_paise": number,"payment_mode": string,"payment_status": string,"project_id": string | null,"receipt_path": string | null,"recurring_frequency": string | null,"reference_number": string | null,"reversed_expense_id": string | null,"shared_digital_mkt_percent": number,"shared_web_dev_percent": number,"vendor_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise": number,"bill_url"?: string | null,"business_division": string,"category": string,"created_at"?: string,"customer_id"?: string | null,"expense_date"?: string,"expense_number": string,"id"?: string,"idempotency_key"?: string | null,"is_recurring"?: boolean,"notes"?: string | null,"paid_paise"?: number,"payment_mode": string,"payment_status"?: string,"project_id"?: string | null,"receipt_path"?: string | null,"recurring_frequency"?: string | null,"reference_number"?: string | null,"reversed_expense_id"?: string | null,"shared_digital_mkt_percent"?: number,"shared_web_dev_percent"?: number,"vendor_name": string
                  }
                  Update: {
                    "amount_paise"?: number,"bill_url"?: string | null,"business_division"?: string,"category"?: string,"created_at"?: string,"customer_id"?: string | null,"expense_date"?: string,"expense_number"?: string,"id"?: string,"idempotency_key"?: string | null,"is_recurring"?: boolean,"notes"?: string | null,"paid_paise"?: number,"payment_mode"?: string,"payment_status"?: string,"project_id"?: string | null,"receipt_path"?: string | null,"recurring_frequency"?: string | null,"reference_number"?: string | null,"reversed_expense_id"?: string | null,"shared_digital_mkt_percent"?: number,"shared_web_dev_percent"?: number,"vendor_name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "company_expenses_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_expenses_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_expenses_reversed_expense_id_fkey"
      columns: ["reversed_expense_id"]
isOneToOne: false
      referencedRelation: "company_expenses"
      referencedColumns: ["id"]
    }
                  ]
                },"custom_field_definitions": {
                  Row: {
                    "created_at": string,"field_key": string,"field_type": string,"id": string,"is_active": boolean,"is_required": boolean,"label": string,"options": NonNullable<Json>,"sort_order": number,"target_module": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"field_key": string,"field_type": string,"id"?: string,"is_active"?: boolean,"is_required"?: boolean,"label": string,"options"?: NonNullable<Json>,"sort_order"?: number,"target_module": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"field_key"?: string,"field_type"?: string,"id"?: string,"is_active"?: boolean,"is_required"?: boolean,"label"?: string,"options"?: NonNullable<Json>,"sort_order"?: number,"target_module"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"custom_field_values": {
                  Row: {
                    "created_at": string,"definition_id": string,"entity_id": string,"id": string,"target_module": string,"updated_at": string,"value_text": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"definition_id": string,"entity_id": string,"id"?: string,"target_module": string,"updated_at"?: string,"value_text"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"definition_id"?: string,"entity_id"?: string,"id"?: string,"target_module"?: string,"updated_at"?: string,"value_text"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "custom_field_values_definition_id_fkey"
      columns: ["definition_id"]
isOneToOne: false
      referencedRelation: "custom_field_definitions"
      referencedColumns: ["id"]
    }
                  ]
                },"customer_business_divisions": {
                  Row: {
                    "customer_id": string,"division_code": Database["public"]['Enums']["business_division_code"]
                  }
                  ComputedFields: never
                  Insert: {
                    "customer_id": string,"division_code": Database["public"]['Enums']["business_division_code"]
                  }
                  Update: {
                    "customer_id"?: string,"division_code"?: Database["public"]['Enums']["business_division_code"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "customer_business_divisions_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    }
                  ]
                },"customer_inquiries": {
                  Row: {
                    "budget_range": string | null,"business_name": string | null,"converted_customer_id": string | null,"converted_lead_id": string | null,"country": string,"created_at": string,"email": string,"id": string,"message": string | null,"name": string,"phone": string,"services": NonNullable<Json>,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "budget_range"?: string | null,"business_name"?: string | null,"converted_customer_id"?: string | null,"converted_lead_id"?: string | null,"country"?: string,"created_at"?: string,"email": string,"id"?: string,"message"?: string | null,"name": string,"phone": string,"services"?: NonNullable<Json>,"status": string
                  }
                  Update: {
                    "budget_range"?: string | null,"business_name"?: string | null,"converted_customer_id"?: string | null,"converted_lead_id"?: string | null,"country"?: string,"created_at"?: string,"email"?: string,"id"?: string,"message"?: string | null,"name"?: string,"phone"?: string,"services"?: NonNullable<Json>,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customer_inquiries_converted_customer_id_fkey"
      columns: ["converted_customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "customer_inquiries_converted_lead_id_fkey"
      columns: ["converted_lead_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["id"]
    }
                  ]
                },"customer_responsibility_history": {
                  Row: {
                    "actor_admin_id": string | null,"created_at": string,"customer_id": string,"effective_from": string,"id": string,"new_worker_id": string | null,"previous_worker_id": string | null,"reason": string | null,"responsibility_type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_admin_id"?: string | null,"created_at"?: string,"customer_id": string,"effective_from"?: string,"id"?: string,"new_worker_id"?: string | null,"previous_worker_id"?: string | null,"reason"?: string | null,"responsibility_type": string
                  }
                  Update: {
                    "actor_admin_id"?: string | null,"created_at"?: string,"customer_id"?: string,"effective_from"?: string,"id"?: string,"new_worker_id"?: string | null,"previous_worker_id"?: string | null,"reason"?: string | null,"responsibility_type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customer_responsibility_history_actor_admin_id_fkey"
      columns: ["actor_admin_id"]
isOneToOne: false
      referencedRelation: "admin_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "customer_responsibility_history_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "customer_responsibility_history_new_worker_id_fkey"
      columns: ["new_worker_id"]
isOneToOne: false
      referencedRelation: "workers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "customer_responsibility_history_previous_worker_id_fkey"
      columns: ["previous_worker_id"]
isOneToOne: false
      referencedRelation: "workers"
      referencedColumns: ["id"]
    }
                  ]
                },"customers": {
                  Row: {
                    "account_manager_id": string | null,"acquisition_source": string | null,"billing_address": string,"business_division": Database["public"]['Enums']["business_division_code"],"code": string,"company_name": string,"contact_person": string,"country": string | null,"created_at": string,"custom_fields": NonNullable<Json>,"email": string,"gstin": string | null,"id": string,"notes": string | null,"onboarded_by_admin_id": string | null,"original_acquisition_owner_id": string | null,"phone": string,"postal_code": string | null,"sales_representative_id": string | null,"state_region": string | null,"status": string,"updated_at": string,"whatsapp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "account_manager_id"?: string | null,"acquisition_source"?: string | null,"billing_address": string,"business_division"?: Database["public"]['Enums']["business_division_code"],"code"?: string,"company_name": string,"contact_person": string,"country"?: string | null,"created_at"?: string,"custom_fields"?: NonNullable<Json>,"email": string,"gstin"?: string | null,"id"?: string,"notes"?: string | null,"onboarded_by_admin_id"?: string | null,"original_acquisition_owner_id"?: string | null,"phone": string,"postal_code"?: string | null,"sales_representative_id"?: string | null,"state_region"?: string | null,"status"?: string,"updated_at"?: string,"whatsapp"?: string | null
                  }
                  Update: {
                    "account_manager_id"?: string | null,"acquisition_source"?: string | null,"billing_address"?: string,"business_division"?: Database["public"]['Enums']["business_division_code"],"code"?: string,"company_name"?: string,"contact_person"?: string,"country"?: string | null,"created_at"?: string,"custom_fields"?: NonNullable<Json>,"email"?: string,"gstin"?: string | null,"id"?: string,"notes"?: string | null,"onboarded_by_admin_id"?: string | null,"original_acquisition_owner_id"?: string | null,"phone"?: string,"postal_code"?: string | null,"sales_representative_id"?: string | null,"state_region"?: string | null,"status"?: string,"updated_at"?: string,"whatsapp"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "customers_account_manager_id_fkey"
      columns: ["account_manager_id"]
isOneToOne: false
      referencedRelation: "workers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "customers_onboarded_by_admin_id_fkey"
      columns: ["onboarded_by_admin_id"]
isOneToOne: false
      referencedRelation: "admin_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "customers_original_acquisition_owner_id_fkey"
      columns: ["original_acquisition_owner_id"]
isOneToOne: false
      referencedRelation: "workers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "customers_sales_representative_id_fkey"
      columns: ["sales_representative_id"]
isOneToOne: false
      referencedRelation: "workers"
      referencedColumns: ["id"]
    }
                  ]
                },"emi_instalments": {
                  Row: {
                    "amount_paise": number,"created_at": string,"due_date": string,"emi_id": string,"id": string,"instalment_number": number,"paid_date": string | null,"payment_id": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise": number,"created_at"?: string,"due_date": string,"emi_id": string,"id"?: string,"instalment_number": number,"paid_date"?: string | null,"payment_id"?: string | null,"status"?: string
                  }
                  Update: {
                    "amount_paise"?: number,"created_at"?: string,"due_date"?: string,"emi_id"?: string,"id"?: string,"instalment_number"?: number,"paid_date"?: string | null,"payment_id"?: string | null,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "emi_instalments_emi_id_fkey"
      columns: ["emi_id"]
isOneToOne: false
      referencedRelation: "emi_plans"
      referencedColumns: ["id"]
    }
                  ]
                },"emi_plans": {
                  Row: {
                    "business_division": string,"charge_paise": number,"charge_type": string | null,"charge_value": number | null,"created_at": string,"customer_id": string,"down_payment_paise": number,"duration_months": number,"emi_number": string,"id": string,"invoice_id": string | null,"monthly_instalment_paise": number,"schedule_source": string,"start_date": string,"status": string,"total_payable_paise": number,"total_principal_paise": number
                  }
                  ComputedFields: never
                  Insert: {
                    "business_division": string,"charge_paise"?: number,"charge_type"?: string | null,"charge_value"?: number | null,"created_at"?: string,"customer_id": string,"down_payment_paise"?: number,"duration_months": number,"emi_number": string,"id"?: string,"invoice_id"?: string | null,"monthly_instalment_paise": number,"schedule_source"?: string,"start_date"?: string,"status"?: string,"total_payable_paise": number,"total_principal_paise": number
                  }
                  Update: {
                    "business_division"?: string,"charge_paise"?: number,"charge_type"?: string | null,"charge_value"?: number | null,"created_at"?: string,"customer_id"?: string,"down_payment_paise"?: number,"duration_months"?: number,"emi_number"?: string,"id"?: string,"invoice_id"?: string | null,"monthly_instalment_paise"?: number,"schedule_source"?: string,"start_date"?: string,"status"?: string,"total_payable_paise"?: number,"total_principal_paise"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "emi_plans_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "emi_plans_invoice_id_fkey"
      columns: ["invoice_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id"]
    }
                  ]
                },"expense_budgets": {
                  Row: {
                    "budget_paise": number,"business_division": string,"category": string,"created_at": string,"id": string,"period_month": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "budget_paise": number,"business_division": string,"category": string,"created_at"?: string,"id"?: string,"period_month": string,"updated_at"?: string
                  }
                  Update: {
                    "budget_paise"?: number,"business_division"?: string,"category"?: string,"created_at"?: string,"id"?: string,"period_month"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"instagram_reels": {
                  Row: {
                    "created_at": string,"display_order": number,"enabled": boolean,"id": string,"reel_url": string,"shortcode": string,"status": string,"title": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_order"?: number,"enabled"?: boolean,"id"?: string,"reel_url": string,"shortcode": string,"status"?: string,"title"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"display_order"?: number,"enabled"?: boolean,"id"?: string,"reel_url"?: string,"shortcode"?: string,"status"?: string,"title"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"internship_applications": {
                  Row: {
                    "application_code": string,"applied_date": string,"college": string | null,"created_at": string,"email": string,"full_name": string,"id": string,"notes": string | null,"phone": string,"portfolio_url": string | null,"rating": string | null,"resume_path": string | null,"role_applied": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application_code": string,"applied_date"?: string,"college"?: string | null,"created_at"?: string,"email": string,"full_name": string,"id"?: string,"notes"?: string | null,"phone": string,"portfolio_url"?: string | null,"rating"?: string | null,"resume_path"?: string | null,"role_applied": string,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "application_code"?: string,"applied_date"?: string,"college"?: string | null,"created_at"?: string,"email"?: string,"full_name"?: string,"id"?: string,"notes"?: string | null,"phone"?: string,"portfolio_url"?: string | null,"rating"?: string | null,"resume_path"?: string | null,"role_applied"?: string,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"invoice_items": {
                  Row: {
                    "amount_paise": number,"billing_timeline": string,"created_at": string,"description": string,"discount_paise": number,"discount_type": string | null,"discount_value": number | null,"end_date": string | null,"id": string,"invoice_id": string,"occurrence_id": string | null,"quantity": number,"rate_paise": number,"service_id": string | null,"start_date": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise": number,"billing_timeline": string,"created_at"?: string,"description": string,"discount_paise"?: number,"discount_type"?: string | null,"discount_value"?: number | null,"end_date"?: string | null,"id"?: string,"invoice_id": string,"occurrence_id"?: string | null,"quantity"?: number,"rate_paise": number,"service_id"?: string | null,"start_date"?: string | null
                  }
                  Update: {
                    "amount_paise"?: number,"billing_timeline"?: string,"created_at"?: string,"description"?: string,"discount_paise"?: number,"discount_type"?: string | null,"discount_value"?: number | null,"end_date"?: string | null,"id"?: string,"invoice_id"?: string,"occurrence_id"?: string | null,"quantity"?: number,"rate_paise"?: number,"service_id"?: string | null,"start_date"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoice_items_invoice_id_fkey"
      columns: ["invoice_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoice_items_occurrence_id_fkey"
      columns: ["occurrence_id"]
isOneToOne: false
      referencedRelation: "billing_occurrences"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoice_items_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "services"
      referencedColumns: ["id"]
    }
                  ]
                },"invoices": {
                  Row: {
                    "advance_applied_paise": number,"agreement_id": string | null,"balance_paise": number,"business_division": string,"cgst_paise": number,"company_snapshot": Json | null,"created_at": string,"customer_id": string,"customer_snapshot": Json | null,"discount_paise": number,"discount_type": string | null,"discount_value": number | null,"due_date": string,"emi_instalment_id": string | null,"emi_plan_id": string | null,"gst_enabled": boolean,"gst_rate_percent": number | null,"gst_type": string | null,"id": string,"igst_paise": number,"invoice_number": string,"invoice_type": string,"issue_date": string,"notes": string | null,"paid_paise": number,"payment_mode": string | null,"payment_terms": string | null,"project_id": string | null,"refund_status": string,"refunded_paise": number,"sgst_paise": number,"split_details": Json | null,"status": string,"subtotal_paise": number,"terms_and_conditions": string | null,"total_paise": number,"total_tax_paise": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "advance_applied_paise"?: number,"agreement_id"?: string | null,"balance_paise"?: number,"business_division": string,"cgst_paise"?: number,"company_snapshot"?: Json | null,"created_at"?: string,"customer_id": string,"customer_snapshot"?: Json | null,"discount_paise"?: number,"discount_type"?: string | null,"discount_value"?: number | null,"due_date": string,"emi_instalment_id"?: string | null,"emi_plan_id"?: string | null,"gst_enabled"?: boolean,"gst_rate_percent"?: number | null,"gst_type"?: string | null,"id"?: string,"igst_paise"?: number,"invoice_number": string,"invoice_type": string,"issue_date"?: string,"notes"?: string | null,"paid_paise"?: number,"payment_mode"?: string | null,"payment_terms"?: string | null,"project_id"?: string | null,"refund_status"?: string,"refunded_paise"?: number,"sgst_paise"?: number,"split_details"?: Json | null,"status"?: string,"subtotal_paise"?: number,"terms_and_conditions"?: string | null,"total_paise"?: number,"total_tax_paise"?: number,"updated_at"?: string
                  }
                  Update: {
                    "advance_applied_paise"?: number,"agreement_id"?: string | null,"balance_paise"?: number,"business_division"?: string,"cgst_paise"?: number,"company_snapshot"?: Json | null,"created_at"?: string,"customer_id"?: string,"customer_snapshot"?: Json | null,"discount_paise"?: number,"discount_type"?: string | null,"discount_value"?: number | null,"due_date"?: string,"emi_instalment_id"?: string | null,"emi_plan_id"?: string | null,"gst_enabled"?: boolean,"gst_rate_percent"?: number | null,"gst_type"?: string | null,"id"?: string,"igst_paise"?: number,"invoice_number"?: string,"invoice_type"?: string,"issue_date"?: string,"notes"?: string | null,"paid_paise"?: number,"payment_mode"?: string | null,"payment_terms"?: string | null,"project_id"?: string | null,"refund_status"?: string,"refunded_paise"?: number,"sgst_paise"?: number,"split_details"?: Json | null,"status"?: string,"subtotal_paise"?: number,"terms_and_conditions"?: string | null,"total_paise"?: number,"total_tax_paise"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoices_agreement_id_fkey"
      columns: ["agreement_id"]
isOneToOne: false
      referencedRelation: "commercial_agreements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_emi_instalment_id_fkey"
      columns: ["emi_instalment_id"]
isOneToOne: false
      referencedRelation: "emi_instalments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_emi_plan_id_fkey"
      columns: ["emi_plan_id"]
isOneToOne: false
      referencedRelation: "emi_plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    }
                  ]
                },"leads": {
                  Row: {
                    "assigned_worker_id": string | null,"business_division": string,"company": string,"converted_customer_id": string | null,"created_at": string,"email": string | null,"estimated_value_paise": number,"id": string,"lead_code": string,"name": string,"next_follow_up_date": string | null,"phone": string,"remarks": string | null,"source": string,"stage": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_worker_id"?: string | null,"business_division": string,"company": string,"converted_customer_id"?: string | null,"created_at"?: string,"email"?: string | null,"estimated_value_paise"?: number,"id"?: string,"lead_code": string,"name": string,"next_follow_up_date"?: string | null,"phone": string,"remarks"?: string | null,"source"?: string,"stage": string,"updated_at"?: string
                  }
                  Update: {
                    "assigned_worker_id"?: string | null,"business_division"?: string,"company"?: string,"converted_customer_id"?: string | null,"created_at"?: string,"email"?: string | null,"estimated_value_paise"?: number,"id"?: string,"lead_code"?: string,"name"?: string,"next_follow_up_date"?: string | null,"phone"?: string,"remarks"?: string | null,"source"?: string,"stage"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "leads_assigned_worker_id_fkey"
      columns: ["assigned_worker_id"]
isOneToOne: false
      referencedRelation: "workers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_converted_customer_id_fkey"
      columns: ["converted_customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    }
                  ]
                },"notification_preferences": {
                  Row: {
                    "email_invoice_overdue": boolean,"email_invoice_paid": boolean,"email_large_expense": boolean,"email_lead_assigned": boolean,"email_new_inquiry": boolean,"id": string,"updated_at": string,"user_id": string,"weekly_digest": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "email_invoice_overdue"?: boolean,"email_invoice_paid"?: boolean,"email_large_expense"?: boolean,"email_lead_assigned"?: boolean,"email_new_inquiry"?: boolean,"id"?: string,"updated_at"?: string,"user_id": string,"weekly_digest"?: boolean
                  }
                  Update: {
                    "email_invoice_overdue"?: boolean,"email_invoice_paid"?: boolean,"email_large_expense"?: boolean,"email_lead_assigned"?: boolean,"email_new_inquiry"?: boolean,"id"?: string,"updated_at"?: string,"user_id"?: string,"weekly_digest"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_preferences_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "admin_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notification_states": {
                  Row: {
                    "actor_email": string | null,"alert_key": string,"id": string,"snoozed_until": string | null,"state": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_email"?: string | null,"alert_key": string,"id"?: string,"snoozed_until"?: string | null,"state": string,"updated_at"?: string
                  }
                  Update: {
                    "actor_email"?: string | null,"alert_key"?: string,"id"?: string,"snoozed_until"?: string | null,"state"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"payment_followups": {
                  Row: {
                    "actor_email": string,"alert_key": string,"channel": string,"created_at": string,"customer_id": string | null,"id": string,"promised_date": string | null,"remark": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_email": string,"alert_key": string,"channel": string,"created_at"?: string,"customer_id"?: string | null,"id"?: string,"promised_date"?: string | null,"remark": string
                  }
                  Update: {
                    "actor_email"?: string,"alert_key"?: string,"channel"?: string,"created_at"?: string,"customer_id"?: string | null,"id"?: string,"promised_date"?: string | null,"remark"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_followups_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "allocation_type": string,"amount_paise": number,"business_division": string,"created_at": string,"customer_id": string,"id": string,"idempotency_key": string | null,"invoice_id": string | null,"payment_date": string,"payment_mode": string,"payment_number": string,"reference_note": string | null,"reversed_at": string | null,"reversed_by": string | null,"reversal_reason": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "allocation_type": string,"amount_paise": number,"business_division": string,"created_at"?: string,"customer_id": string,"id"?: string,"idempotency_key"?: string | null,"invoice_id"?: string | null,"payment_date"?: string,"payment_mode": string,"payment_number": string,"reference_note"?: string | null,"reversed_at"?: string | null,"reversed_by"?: string | null,"reversal_reason"?: string | null
                  }
                  Update: {
                    "allocation_type"?: string,"amount_paise"?: number,"business_division"?: string,"created_at"?: string,"customer_id"?: string,"id"?: string,"idempotency_key"?: string | null,"invoice_id"?: string | null,"payment_date"?: string,"payment_mode"?: string,"payment_number"?: string,"reference_note"?: string | null,"reversed_at"?: string | null,"reversed_by"?: string | null,"reversal_reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_invoice_id_fkey"
      columns: ["invoice_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id"]
    }
                  ]
                },"private_attachments": {
                  Row: {
                    "bound_at": string | null,"created_at": string,"field_definition_id": string | null,"id": string,"mime_type": string,"object_path": string,"original_filename": string,"record_id": string | null,"size_bytes": number,"status": string,"storage_bucket": string,"target_module": string,"uploaded_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "bound_at"?: string | null,"created_at"?: string,"field_definition_id"?: string | null,"id"?: string,"mime_type": string,"object_path": string,"original_filename": string,"record_id"?: string | null,"size_bytes": number,"status"?: string,"storage_bucket": string,"target_module": string,"uploaded_by"?: string | null
                  }
                  Update: {
                    "bound_at"?: string | null,"created_at"?: string,"field_definition_id"?: string | null,"id"?: string,"mime_type"?: string,"object_path"?: string,"original_filename"?: string,"record_id"?: string | null,"size_bytes"?: number,"status"?: string,"storage_bucket"?: string,"target_module"?: string,"uploaded_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "private_attachments_field_definition_id_fkey"
      columns: ["field_definition_id"]
isOneToOne: false
      referencedRelation: "custom_field_definitions"
      referencedColumns: ["id"]
    }
                  ]
                },"project_assignments": {
                  Row: {
                    "assigned_at": string,"project_id": string,"role": string,"worker_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_at"?: string,"project_id": string,"role"?: string,"worker_id": string
                  }
                  Update: {
                    "assigned_at"?: string,"project_id"?: string,"role"?: string,"worker_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "project_assignments_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "project_assignments_worker_id_fkey"
      columns: ["worker_id"]
isOneToOne: false
      referencedRelation: "workers"
      referencedColumns: ["id"]
    }
                  ]
                },"project_milestones": {
                  Row: {
                    "created_at": string,"id": string,"project_id": string,"status": string,"target_date": string,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"project_id": string,"status"?: string,"target_date": string,"title": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"project_id"?: string,"status"?: string,"target_date"?: string,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "project_milestones_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    }
                  ]
                },"project_services": {
                  Row: {
                    "agreed_rate_paise": number,"billing_timeline": string,"id": string,"project_id": string,"quantity": number,"service_id": string,"subtotal_paise": number
                  }
                  ComputedFields: never
                  Insert: {
                    "agreed_rate_paise": number,"billing_timeline": string,"id"?: string,"project_id": string,"quantity"?: number,"service_id": string,"subtotal_paise": number
                  }
                  Update: {
                    "agreed_rate_paise"?: number,"billing_timeline"?: string,"id"?: string,"project_id"?: string,"quantity"?: number,"service_id"?: string,"subtotal_paise"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "project_services_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "project_services_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "services"
      referencedColumns: ["id"]
    }
                  ]
                },"projects": {
                  Row: {
                    "actual_completion_date": string | null,"agreed_value_paise": number,"business_division": Database["public"]['Enums']["business_division_code"],"code": string,"created_at": string,"customer_id": string,"description": string | null,"expected_completion_date": string,"id": string,"name": string,"notes": string | null,"project_manager_id": string | null,"start_date": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actual_completion_date"?: string | null,"agreed_value_paise"?: number,"business_division": Database["public"]['Enums']["business_division_code"],"code"?: string,"created_at"?: string,"customer_id": string,"description"?: string | null,"expected_completion_date": string,"id"?: string,"name": string,"notes"?: string | null,"project_manager_id"?: string | null,"start_date": string,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "actual_completion_date"?: string | null,"agreed_value_paise"?: number,"business_division"?: Database["public"]['Enums']["business_division_code"],"code"?: string,"created_at"?: string,"customer_id"?: string,"description"?: string | null,"expected_completion_date"?: string,"id"?: string,"name"?: string,"notes"?: string | null,"project_manager_id"?: string | null,"start_date"?: string,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "projects_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "projects_project_manager_id_fkey"
      columns: ["project_manager_id"]
isOneToOne: false
      referencedRelation: "workers"
      referencedColumns: ["id"]
    }
                  ]
                },"recurring_expense_job_runs": {
                  Row: {
                    "created_at": string,"error_message": string | null,"generated_expense_id": string | null,"id": string,"occurrence_date": string,"schedule_id": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"error_message"?: string | null,"generated_expense_id"?: string | null,"id"?: string,"occurrence_date": string,"schedule_id": string,"status": string
                  }
                  Update: {
                    "created_at"?: string,"error_message"?: string | null,"generated_expense_id"?: string | null,"id"?: string,"occurrence_date"?: string,"schedule_id"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recurring_expense_job_runs_generated_expense_id_fkey"
      columns: ["generated_expense_id"]
isOneToOne: false
      referencedRelation: "company_expenses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recurring_expense_job_runs_schedule_id_fkey"
      columns: ["schedule_id"]
isOneToOne: false
      referencedRelation: "recurring_expense_schedules"
      referencedColumns: ["id"]
    }
                  ]
                },"recurring_expense_schedules": {
                  Row: {
                    "amount_paise": number,"anchor_day": number,"business_division": string,"category": string,"created_at": string,"description": string | null,"end_date": string | null,"expense_template_id": string | null,"frequency": string,"id": string,"last_run_at": string | null,"next_occurrence_date": string,"payment_mode": string,"start_date": string,"status": string,"updated_at": string,"vendor_name": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise": number,"anchor_day": number,"business_division": string,"category": string,"created_at"?: string,"description"?: string | null,"end_date"?: string | null,"expense_template_id"?: string | null,"frequency": string,"id"?: string,"last_run_at"?: string | null,"next_occurrence_date": string,"payment_mode": string,"start_date": string,"status"?: string,"updated_at"?: string,"vendor_name"?: string | null
                  }
                  Update: {
                    "amount_paise"?: number,"anchor_day"?: number,"business_division"?: string,"category"?: string,"created_at"?: string,"description"?: string | null,"end_date"?: string | null,"expense_template_id"?: string | null,"frequency"?: string,"id"?: string,"last_run_at"?: string | null,"next_occurrence_date"?: string,"payment_mode"?: string,"start_date"?: string,"status"?: string,"updated_at"?: string,"vendor_name"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "recurring_expense_schedules_expense_template_id_fkey"
      columns: ["expense_template_id"]
isOneToOne: false
      referencedRelation: "company_expenses"
      referencedColumns: ["id"]
    }
                  ]
                },"referral_commissions": {
                  Row: {
                    "actor_email": string | null,"amount_paise": number,"created_at": string,"event_date": string,"event_type": string,"id": string,"idempotency_key": string | null,"invoice_id": string | null,"notes": string | null,"partner_id": string,"payment_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_email"?: string | null,"amount_paise": number,"created_at"?: string,"event_date"?: string,"event_type": string,"id"?: string,"idempotency_key"?: string | null,"invoice_id"?: string | null,"notes"?: string | null,"partner_id": string,"payment_id"?: string | null
                  }
                  Update: {
                    "actor_email"?: string | null,"amount_paise"?: number,"created_at"?: string,"event_date"?: string,"event_type"?: string,"id"?: string,"idempotency_key"?: string | null,"invoice_id"?: string | null,"notes"?: string | null,"partner_id"?: string,"payment_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "referral_commissions_invoice_id_fkey"
      columns: ["invoice_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "referral_commissions_partner_id_fkey"
      columns: ["partner_id"]
isOneToOne: false
      referencedRelation: "referral_partners"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "referral_commissions_payment_id_fkey"
      columns: ["payment_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["id"]
    }
                  ]
                },"referral_partners": {
                  Row: {
                    "balance_paise": number,"cap_paise": number | null,"commission_type": string,"commission_value": number,"contact_email": string | null,"contact_phone": string | null,"created_at": string,"earned_paise": number,"effective_from": string | null,"effective_to": string | null,"id": string,"idempotency_key": string | null,"paid_paise": number,"partner_code": string,"partner_name": string,"policy_type": string,"referred_customer_id": string | null,"referred_customer_name": string,"referrer_customer_id": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "balance_paise"?: number,"cap_paise"?: number | null,"commission_type": string,"commission_value": number,"contact_email"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"earned_paise"?: number,"effective_from"?: string | null,"effective_to"?: string | null,"id"?: string,"idempotency_key"?: string | null,"paid_paise"?: number,"partner_code": string,"partner_name": string,"policy_type"?: string,"referred_customer_id"?: string | null,"referred_customer_name": string,"referrer_customer_id"?: string | null,"status": string
                  }
                  Update: {
                    "balance_paise"?: number,"cap_paise"?: number | null,"commission_type"?: string,"commission_value"?: number,"contact_email"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"earned_paise"?: number,"effective_from"?: string | null,"effective_to"?: string | null,"id"?: string,"idempotency_key"?: string | null,"paid_paise"?: number,"partner_code"?: string,"partner_name"?: string,"policy_type"?: string,"referred_customer_id"?: string | null,"referred_customer_name"?: string,"referrer_customer_id"?: string | null,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "referral_partners_referred_customer_id_fkey"
      columns: ["referred_customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "referral_partners_referrer_customer_id_fkey"
      columns: ["referrer_customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    }
                  ]
                },"referral_payouts": {
                  Row: {
                    "amount_paise": number,"created_at": string,"id": string,"idempotency_key": string | null,"partner_id": string,"payment_mode": string,"payout_date": string,"reference_note": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise": number,"created_at"?: string,"id"?: string,"idempotency_key"?: string | null,"partner_id": string,"payment_mode": string,"payout_date": string,"reference_note"?: string | null
                  }
                  Update: {
                    "amount_paise"?: number,"created_at"?: string,"id"?: string,"idempotency_key"?: string | null,"partner_id"?: string,"payment_mode"?: string,"payout_date"?: string,"reference_note"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "referral_payouts_partner_id_fkey"
      columns: ["partner_id"]
isOneToOne: false
      referencedRelation: "referral_partners"
      referencedColumns: ["id"]
    }
                  ]
                },"refunds": {
                  Row: {
                    "advance_order_id": string | null,"business_division": string,"created_at": string,"customer_id": string,"id": string,"invoice_id": string | null,"payment_id": string | null,"processed_at": string,"reason": string,"refund_amount_paise": number,"refund_mode": string,"refund_number": string,"refund_type": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "advance_order_id"?: string | null,"business_division": string,"created_at"?: string,"customer_id": string,"id"?: string,"invoice_id"?: string | null,"payment_id"?: string | null,"processed_at"?: string,"reason": string,"refund_amount_paise": number,"refund_mode": string,"refund_number": string,"refund_type"?: string,"status"?: string
                  }
                  Update: {
                    "advance_order_id"?: string | null,"business_division"?: string,"created_at"?: string,"customer_id"?: string,"id"?: string,"invoice_id"?: string | null,"payment_id"?: string | null,"processed_at"?: string,"reason"?: string,"refund_amount_paise"?: number,"refund_mode"?: string,"refund_number"?: string,"refund_type"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "refunds_advance_order_id_fkey"
      columns: ["advance_order_id"]
isOneToOne: false
      referencedRelation: "advance_orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "refunds_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "refunds_invoice_id_fkey"
      columns: ["invoice_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "refunds_payment_id_fkey"
      columns: ["payment_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["id"]
    }
                  ]
                },"security_events": {
                  Row: {
                    "created_at": string,"details": Json | null,"event_type": Database["public"]['Enums']["security_event_type"],"id": string,"ip_address": string | null,"user_agent": string | null,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"details"?: Json | null,"event_type": Database["public"]['Enums']["security_event_type"],"id"?: string,"ip_address"?: string | null,"user_agent"?: string | null,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"details"?: Json | null,"event_type"?: Database["public"]['Enums']["security_event_type"],"id"?: string,"ip_address"?: string | null,"user_agent"?: string | null,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"service_billing_timelines": {
                  Row: {
                    "id": string,"price_paise": number,"service_id": string,"timeline": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"price_paise": number,"service_id": string,"timeline": string
                  }
                  Update: {
                    "id"?: string,"price_paise"?: number,"service_id"?: string,"timeline"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "service_billing_timelines_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "services"
      referencedColumns: ["id"]
    }
                  ]
                },"services": {
                  Row: {
                    "business_division": Database["public"]['Enums']["business_division_code"],"code": string,"created_at": string,"default_price_paise": number,"default_timeline": string,"description": string | null,"id": string,"name": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_division": Database["public"]['Enums']["business_division_code"],"code"?: string,"created_at"?: string,"default_price_paise": number,"default_timeline": string,"description"?: string | null,"id"?: string,"name": string,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "business_division"?: Database["public"]['Enums']["business_division_code"],"code"?: string,"created_at"?: string,"default_price_paise"?: number,"default_timeline"?: string,"description"?: string | null,"id"?: string,"name"?: string,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"website_public_settings": {
                  Row: {
                    "careers_internship_form_url": string,"careers_job_form_url": string,"consultation_booking_url": string,"created_at": string,"id": string,"instagram_reels_section_visible": boolean,"official_contact_email": string,"official_phone": string,"reviews_section_visible": boolean,"social_links": NonNullable<Json>,"testimonials_section_visible": boolean,"updated_at": string,"whatsapp_country_code": string,"whatsapp_number": string
                  }
                  ComputedFields: never
                  Insert: {
                    "careers_internship_form_url"?: string,"careers_job_form_url"?: string,"consultation_booking_url"?: string,"created_at"?: string,"id"?: string,"instagram_reels_section_visible"?: boolean,"official_contact_email"?: string,"official_phone"?: string,"reviews_section_visible"?: boolean,"social_links"?: NonNullable<Json>,"testimonials_section_visible"?: boolean,"updated_at"?: string,"whatsapp_country_code"?: string,"whatsapp_number"?: string
                  }
                  Update: {
                    "careers_internship_form_url"?: string,"careers_job_form_url"?: string,"consultation_booking_url"?: string,"created_at"?: string,"id"?: string,"instagram_reels_section_visible"?: boolean,"official_contact_email"?: string,"official_phone"?: string,"reviews_section_visible"?: boolean,"social_links"?: NonNullable<Json>,"testimonials_section_visible"?: boolean,"updated_at"?: string,"whatsapp_country_code"?: string,"whatsapp_number"?: string
                  }
                  Relationships: [
                    
                  ]
                },"website_reviews": {
                  Row: {
                    "avatar_url": string | null,"company_name": string | null,"created_at": string,"customer_name": string,"display_order": number,"id": string,"original_review_url": string | null,"rating": number,"review_text": string,"source": string,"status": string,"updated_at": string,"verified_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"company_name"?: string | null,"created_at"?: string,"customer_name": string,"display_order"?: number,"id"?: string,"original_review_url"?: string | null,"rating"?: number,"review_text": string,"source"?: string,"status"?: string,"updated_at"?: string,"verified_by"?: string | null
                  }
                  Update: {
                    "avatar_url"?: string | null,"company_name"?: string | null,"created_at"?: string,"customer_name"?: string,"display_order"?: number,"id"?: string,"original_review_url"?: string | null,"rating"?: number,"review_text"?: string,"source"?: string,"status"?: string,"updated_at"?: string,"verified_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"website_video_testimonials": {
                  Row: {
                    "company_name": string | null,"created_at": string,"customer_name": string,"description": string | null,"display_order": number,"id": string,"status": string,"thumbnail_url": string | null,"updated_at": string,"video_duration_seconds": number | null,"video_title": string,"video_url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_name"?: string | null,"created_at"?: string,"customer_name": string,"description"?: string | null,"display_order"?: number,"id"?: string,"status"?: string,"thumbnail_url"?: string | null,"updated_at"?: string,"video_duration_seconds"?: number | null,"video_title": string,"video_url": string
                  }
                  Update: {
                    "company_name"?: string | null,"created_at"?: string,"customer_name"?: string,"description"?: string | null,"display_order"?: number,"id"?: string,"status"?: string,"thumbnail_url"?: string | null,"updated_at"?: string,"video_duration_seconds"?: number | null,"video_title"?: string,"video_url"?: string
                  }
                  Relationships: [
                    
                  ]
                },"worker_accounts": {
                  Row: {
                    "auth_user_id": string | null,"created_at": string,"email": string,"id": string,"last_login_at": string | null,"permissions": NonNullable<Json>,"status": string,"updated_at": string,"worker_code": string,"worker_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth_user_id"?: string | null,"created_at"?: string,"email": string,"id"?: string,"last_login_at"?: string | null,"permissions"?: NonNullable<Json>,"status"?: string,"updated_at"?: string,"worker_code": string,"worker_id": string
                  }
                  Update: {
                    "auth_user_id"?: string | null,"created_at"?: string,"email"?: string,"id"?: string,"last_login_at"?: string | null,"permissions"?: NonNullable<Json>,"status"?: string,"updated_at"?: string,"worker_code"?: string,"worker_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "worker_accounts_worker_id_fkey"
      columns: ["worker_id"]
isOneToOne: true
      referencedRelation: "workers"
      referencedColumns: ["id"]
    }
                  ]
                },"worker_business_divisions": {
                  Row: {
                    "division_code": Database["public"]['Enums']["business_division_code"],"worker_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "division_code": Database["public"]['Enums']["business_division_code"],"worker_id": string
                  }
                  Update: {
                    "division_code"?: Database["public"]['Enums']["business_division_code"],"worker_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "worker_business_divisions_worker_id_fkey"
      columns: ["worker_id"]
isOneToOne: false
      referencedRelation: "workers"
      referencedColumns: ["id"]
    }
                  ]
                },"worker_compensation": {
                  Row: {
                    "id": string,"incentive_percentage": number,"monthly_salary_paise": number,"payout_details": Json | null,"payout_method": string | null,"project_rate_paise": number,"updated_at": string,"worker_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"incentive_percentage"?: number,"monthly_salary_paise"?: number,"payout_details"?: Json | null,"payout_method"?: string | null,"project_rate_paise"?: number,"updated_at"?: string,"worker_id": string
                  }
                  Update: {
                    "id"?: string,"incentive_percentage"?: number,"monthly_salary_paise"?: number,"payout_details"?: Json | null,"payout_method"?: string | null,"project_rate_paise"?: number,"updated_at"?: string,"worker_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "worker_compensation_worker_id_fkey"
      columns: ["worker_id"]
isOneToOne: true
      referencedRelation: "workers"
      referencedColumns: ["id"]
    }
                  ]
                },"worker_compensation_configs": {
                  Row: {
                    "account_number": string | null,"approved_terms": string | null,"bank_account_holder": string | null,"bank_name": string | null,"created_at": string,"created_by": string | null,"effective_from": string,"effective_to": string | null,"fixed_incentive_paise": number,"id": string,"ifsc_code": string | null,"is_current": boolean,"monthly_salary_paise": number,"payout_method": string,"percentage_incentive": number,"project_compensation_paise": number,"upi_id": string | null,"worker_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_number"?: string | null,"approved_terms"?: string | null,"bank_account_holder"?: string | null,"bank_name"?: string | null,"created_at"?: string,"created_by"?: string | null,"effective_from"?: string,"effective_to"?: string | null,"fixed_incentive_paise"?: number,"id"?: string,"ifsc_code"?: string | null,"is_current"?: boolean,"monthly_salary_paise"?: number,"payout_method"?: string,"percentage_incentive"?: number,"project_compensation_paise"?: number,"upi_id"?: string | null,"worker_id": string
                  }
                  Update: {
                    "account_number"?: string | null,"approved_terms"?: string | null,"bank_account_holder"?: string | null,"bank_name"?: string | null,"created_at"?: string,"created_by"?: string | null,"effective_from"?: string,"effective_to"?: string | null,"fixed_incentive_paise"?: number,"id"?: string,"ifsc_code"?: string | null,"is_current"?: boolean,"monthly_salary_paise"?: number,"payout_method"?: string,"percentage_incentive"?: number,"project_compensation_paise"?: number,"upi_id"?: string | null,"worker_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "worker_compensation_configs_worker_id_fkey"
      columns: ["worker_id"]
isOneToOne: false
      referencedRelation: "workers"
      referencedColumns: ["id"]
    }
                  ]
                },"worker_login_events": {
                  Row: {
                    "created_at": string,"email": string,"event_type": string,"id": string,"worker_account_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"event_type": string,"id"?: string,"worker_account_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"event_type"?: string,"id"?: string,"worker_account_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "worker_login_events_worker_account_id_fkey"
      columns: ["worker_account_id"]
isOneToOne: false
      referencedRelation: "worker_accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"worker_payroll_ledger": {
                  Row: {
                    "actor_email": string | null,"amount_paise": number,"business_division": string,"created_at": string,"entry_code": string,"entry_date": string,"entry_type": string,"id": string,"idempotency_key": string | null,"notes": string | null,"payment_method": string | null,"period_month": string | null,"project_id": string | null,"reference_note": string | null,"worker_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_email"?: string | null,"amount_paise": number,"business_division"?: string,"created_at"?: string,"entry_code": string,"entry_date"?: string,"entry_type": string,"id"?: string,"idempotency_key"?: string | null,"notes"?: string | null,"payment_method"?: string | null,"period_month"?: string | null,"project_id"?: string | null,"reference_note"?: string | null,"worker_id": string
                  }
                  Update: {
                    "actor_email"?: string | null,"amount_paise"?: number,"business_division"?: string,"created_at"?: string,"entry_code"?: string,"entry_date"?: string,"entry_type"?: string,"id"?: string,"idempotency_key"?: string | null,"notes"?: string | null,"payment_method"?: string | null,"period_month"?: string | null,"project_id"?: string | null,"reference_note"?: string | null,"worker_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "worker_payroll_ledger_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "worker_payroll_ledger_worker_id_fkey"
      columns: ["worker_id"]
isOneToOne: false
      referencedRelation: "workers"
      referencedColumns: ["id"]
    }
                  ]
                },"workers": {
                  Row: {
                    "address": string | null,"code": string,"created_at": string,"designation": string,"email": string,"engagement_type": string,"full_name": string,"id": string,"joining_date": string,"notes": string | null,"phone": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"code"?: string,"created_at"?: string,"designation": string,"email": string,"engagement_type": string,"full_name": string,"id"?: string,"joining_date": string,"notes"?: string | null,"phone": string,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"code"?: string,"created_at"?: string,"designation"?: string,"email"?: string,"engagement_type"?: string,"full_name"?: string,"id"?: string,"joining_date"?: string,"notes"?: string | null,"phone"?: string,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "advance_billing_date":
{ Args: { "p_anchor_day": number,"p_date": string,"p_frequency": string }; Returns: string
                           },
"allocate_advance_to_invoice_atomic":
{ Args: { "p_actor_email"?: string,"p_advance_id": string,"p_amount_paise": number,"p_idempotency_key"?: string,"p_invoice_id": string }; Returns: string
                           },
"correct_duplicate_advance_atomic":
{ Args: { "p_advance_id": string,"p_payment_id": string,"p_reason": string }; Returns: undefined
                           },
"create_advance_order_atomic":
{ Args: { "p_advance": Json,"p_actor_id": string,"p_idempotency_key": string,"p_instalments": Json }; Returns: Json
                           },
"create_commercial_agreement_idempotent":
{ Args: { "p_agreement": Json,"p_actor_id": string,"p_components": Json,"p_idempotency_key": string }; Returns: Json
                           },
"create_invoice_atomic":
{ Args: { "p_actor_id": string,"p_advance_id": string | null,"p_idempotency_key": string,"p_invoice": Json,"p_items": Json,"p_splits": Json }; Returns: Json
                           },
"create_invoice_with_issued_number_atomic":
{ Args: { "p_actor_id": string,"p_advance_id": string | null,"p_idempotency_key": string,"p_invoice": Json,"p_items": Json,"p_splits": Json }; Returns: Json
                           },
"create_project_reconciled_invoice_atomic":
{ Args: { "p_actor_id": string,"p_advance_id": string | null,"p_idempotency_key": string,"p_invoice": Json,"p_items": Json,"p_splits": Json }; Returns: Json
                           },
"create_invoice_with_payment_schedule_atomic":
{ Args: { "p_actor_id": string,"p_idempotency_key": string,"p_invoice": Json,"p_items": Json,"p_schedule": Json }; Returns: Json
                           },
"get_customer_acquisition_analytics":
{ Args: { "p_division"?: string,"p_from"?: string | null,"p_to"?: string | null }; Returns: Json
                           },
"issue_draft_invoice_atomic":
{ Args: { "p_actor_id": string,"p_invoice_id": string }; Returns: Json
                           },
"delete_draft_invoice_atomic":
{ Args: { "p_actor_id": string,"p_invoice_id": string }; Returns: undefined
                           },
"create_emi_plan_atomic":
{ Args: { "p_actor_id": string,"p_idempotency_key": string,"p_plan": Json }; Returns: Json
                           },
"mark_emi_instalment_paid_atomic":
{ Args: { "p_actor_id": string,"p_emi_id": string,"p_instalment_id": string,"p_paid_date": string | null }; Returns: undefined
                           },
"amend_emi_schedule_atomic":
{ Args: { "p_actor_id": string,"p_emi_id": string,"p_reason": string,"p_updates": Json }; Returns: undefined
                           },
"create_service_atomic":
{ Args: { "p_actor_id": string,"p_idempotency_key": string,"p_service": Json,"p_timelines": Json }; Returns: Json
                           },
"amend_commercial_agreement":
{ Args: { "p_agreement_id": string,"p_change_reason": string,"p_effective_from": string,"p_end_date"?: string,"p_name"?: string }; Returns: number
                           },
"cancel_invoice_atomic":
{ Args: { "p_invoice_id": string }; Returns: undefined
                           },
"create_project_atomic":
{ Args: { "p_actor_id": string,"p_assignments": Json,"p_idempotency_key": string,"p_milestones": Json,"p_project": Json,"p_services": Json }; Returns: string
                           },
"create_milestone_billing_occurrence":
{ Args: { "p_milestone_id": string }; Returns: number
                           },
"current_worker_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"deactivate_worker":
{ Args: { "p_worker_id": string }; Returns: undefined
                           },
"generate_customer_code":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"generate_emi_instalment_invoice_atomic":
{ Args: { "p_emi_id": string,"p_instalment_id": string,"p_issue_as_draft"?: boolean }; Returns: string
                           },
"generate_project_code":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"generate_service_code":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"generate_worker_code":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"invoice_from_billing_occurrence":
{ Args: { "p_occurrence_id": string }; Returns: string
                           },
"is_active_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_authorized_financial_caller":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_super_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"mark_spend_rebilled_atomic":
{ Args: { "p_invoice_id": string,"p_spend_id": string }; Returns: undefined
                           },
"process_advance_refund_atomic":
{ Args: { "p_advance_id": string,"p_amount_paise": number,"p_reason": string,"p_refund_mode": string }; Returns: string
                           },
"process_due_billing_schedules":
{ Args: { "p_limit"?: number,"p_now"?: string }; Returns: number
                           },
"process_due_recurring_expenses":
{ Args: { "p_limit"?: number,"p_now"?: string }; Returns: number
                           },
"process_refund_atomic":
{ Args: { "p_amount_paise": number,"p_invoice_id": string,"p_reason": string,"p_refund_mode": string }; Returns: string
                           } |
{ Args: { "p_amount_paise": number,"p_invoice_id": string,"p_payment_id"?: string,"p_reason": string,"p_refund_mode": string }; Returns: string
                           },
"process_refund_idempotent":
{ Args: { "p_actor_id": string,"p_amount_paise": number,"p_idempotency_key": string,"p_invoice_id": string,"p_payment_id": string | null,"p_reason": string,"p_refund_mode": string }; Returns: Json
                           },
"process_advance_refund_idempotent":
{ Args: { "p_actor_id": string,"p_advance_id": string,"p_amount_paise": number,"p_idempotency_key": string,"p_reason": string,"p_refund_mode": string }; Returns: Json
                           },
"reassign_agreement_owner":
{ Args: { "p_agreement_id": string,"p_new_worker_id": string,"p_reason"?: string }; Returns: undefined
                           },
"reassign_customer_responsibility":
{ Args: { "p_customer_id": string,"p_new_worker_id": string,"p_reason"?: string,"p_responsibility_type": string }; Returns: undefined
                           },
"reassign_project_manager":
{ Args: { "p_new_worker_id": string,"p_project_id": string,"p_reason"?: string }; Returns: undefined
                           },
"reassign_project_manager_atomic":
{ Args: { "p_actor_id": string,"p_new_worker_id": string,"p_project_id": string,"p_reason": string }; Returns: undefined
                           },
"record_pass_through_spend_atomic":
{ Args: { "p_amount_paise": number,"p_customer_id": string,"p_customer_name": string,"p_description": string,"p_idempotency_key": string,"p_platform_vendor": string,"p_project_id": string,"p_project_name": string,"p_receipt_path": string,"p_receipt_ref": string,"p_spend_date": string }; Returns: string
                           },
"record_payment_atomic":
{ Args: { "p_allocation_type"?: string,"p_amount_paise": number,"p_business_division": string,"p_customer_id": string,"p_idempotency_key"?: string,"p_invoice_id": string,"p_payment_date"?: string,"p_payment_mode": string,"p_reference_note"?: string }; Returns: string
                           },
"record_project_payment_atomic":
{ Args: { "p_project_id": string,"p_customer_id": string,"p_invoice_id": string | null,"p_payment_type": string,"p_amount_paise": number,"p_payment_mode": string,"p_payment_date": string,"p_reference_note": string | null,"p_idempotency_key": string }; Returns: string
                           },
"get_final_settlement_payment_ids":
{ Args: { "p_project_ids": string[] }; Returns: { payment_id: string }[]
                           },
"edit_payment_atomic":
{ Args: { "p_payment_id": string,"p_amount_paise": number,"p_payment_mode": string,"p_payment_date": string,"p_reference_note": string | null,"p_reason": string }; Returns: undefined
                           },
"edit_expense_atomic":
{ Args: { "p_expense_id": string,"p_patch": Json,"p_reason": string }; Returns: undefined
                           },
"cancel_expense_atomic":
{ Args: { "p_expense_id": string,"p_reason": string }; Returns: undefined
                           },
"record_invoice_schedule_payment_atomic":
{ Args: { "p_actor_id": string,"p_amount_paise": number,"p_idempotency_key": string,"p_instalment_id": string,"p_parent_id": string,"p_payment_date": string,"p_payment_mode": string,"p_reference_note": string | null,"p_schedule_type": string }; Returns: string
                           },
"record_payroll_entry_atomic":
{ Args: { "p_actor_email": string,"p_amount_paise": number,"p_business_division": string,"p_entry_date": string,"p_entry_type": string,"p_idempotency_key": string,"p_notes": string,"p_payment_method": string,"p_period_month": string,"p_project_id": string,"p_reference_note": string,"p_worker_id": string }; Returns: string
                           },
"record_recoverable_reimbursement_atomic":
{ Args: { "p_actor_email": string,"p_amount_paise": number,"p_idempotency_key": string,"p_invoice_id": string,"p_reference_note": string,"p_spend_id": string }; Returns: string
                           },
"record_referral_payout_atomic":
{ Args: { "p_amount_paise": number,"p_partner_id": string,"p_payment_mode": string,"p_reference_note": string }; Returns: string
                           },
"renew_commercial_agreement":
{ Args: { "p_agreement_id": string,"p_new_end_date"?: string }; Returns: string
                           },
"reverse_payment_atomic":
{ Args: { "p_payment_id": string,"p_reason": string }; Returns: undefined
                           },
"settle_advance_instalment_atomic":
{ Args: { "p_advance_id": string,"p_idempotency_key"?: string,"p_instalment_id": string,"p_payment_date"?: string,"p_payment_mode": string }; Returns: string
                           },
"update_service_atomic":
{ Args: { "p_patch": Json,"p_service_id": string,"p_timelines": Json }; Returns: undefined
                           },
"update_project_atomic":
{ Args: { "p_actor_id": string,"p_assignments": Json | null,"p_expected_updated_at": string,"p_patch": Json,"p_project_id": string }; Returns: undefined
                           },
"update_project_status_atomic":
{ Args: { "p_actor_id": string,"p_project_id": string,"p_status": string }; Returns: undefined
                           },
"update_project_milestone_atomic":
{ Args: { "p_actor_id": string,"p_milestone_id": string,"p_project_id": string,"p_status": string }; Returns: number
                           },
"mutate_project_assignment_atomic":
{ Args: { "p_action": string,"p_actor_id": string,"p_project_id": string,"p_reason": string | null,"p_role": string | null,"p_worker_id": string }; Returns: undefined
                           }
          }
          Enums: {
            "admin_role": "SUPER_ADMIN"|"FINANCE_ADMIN"|"OPS_ADMIN","business_division_code": "COMBINED"|"WEB_DEV"|"DIGITAL_MKT","security_event_type": "LOGIN_SUCCESS"|"LOGIN_FAILED"|"MFA_CHALLENGE"|"MFA_SUCCESS"|"MFA_FAILED"|"STEP_UP_EXPIRED"|"LOGOUT"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "admin_role": ["SUPER_ADMIN", "FINANCE_ADMIN", "OPS_ADMIN"],"business_division_code": ["COMBINED", "WEB_DEV", "DIGITAL_MKT"],"security_event_type": ["LOGIN_SUCCESS", "LOGIN_FAILED", "MFA_CHALLENGE", "MFA_SUCCESS", "MFA_FAILED", "STEP_UP_EXPIRED", "LOGOUT"]
          }
        }
} as const
