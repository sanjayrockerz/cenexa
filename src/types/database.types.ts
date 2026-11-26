export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      admin_profiles: {
        Row: {
          id: string; // references auth.users(id)
          email: string;
          full_name: string;
          role: "SUPER_ADMIN" | "FINANCE_ADMIN" | "OPS_ADMIN";
          business_division: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";
          is_active: boolean;
          mfa_enabled: boolean;
          last_mfa_step_up_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name: string;
          role?: "SUPER_ADMIN" | "FINANCE_ADMIN" | "OPS_ADMIN";
          business_division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";
          is_active?: boolean;
          mfa_enabled?: boolean;
          last_mfa_step_up_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          full_name?: string;
          role?: "SUPER_ADMIN" | "FINANCE_ADMIN" | "OPS_ADMIN";
          business_division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";
          is_active?: boolean;
          mfa_enabled?: boolean;
          last_mfa_step_up_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      business_divisions: {
        Row: {
          id: string;
          code: "WEB_DEV" | "DIGITAL_MKT";
          name: string;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          code: "WEB_DEV" | "DIGITAL_MKT";
          name: string;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          code?: "WEB_DEV" | "DIGITAL_MKT";
          name?: string;
          is_active?: boolean;
          created_at?: string;
        };
      };
      agency_settings: {
        Row: {
          id: string;
          agency_name: string;
          legal_name: string;
          gstin: string;
          cin: string | null;
          pan: string;
          primary_currency: string;
          fiscal_year_start: string;
          invoice_prefix: string;
          default_payment_terms_days: number;
          support_email: string;
          billing_email: string;
          address_line1: string;
          address_city: string;
          address_state: string;
          address_country: string;
          address_pincode: string;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          id?: string;
          agency_name?: string;
          legal_name?: string;
          gstin?: string;
          cin?: string | null;
          pan?: string;
          primary_currency?: string;
          fiscal_year_start?: string;
          invoice_prefix?: string;
          default_payment_terms_days?: number;
          support_email?: string;
          billing_email?: string;
          address_line1?: string;
          address_city?: string;
          address_state?: string;
          address_country?: string;
          address_pincode?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          id?: string;
          agency_name?: string;
          legal_name?: string;
          gstin?: string;
          cin?: string | null;
          pan?: string;
          primary_currency?: string;
          fiscal_year_start?: string;
          invoice_prefix?: string;
          default_payment_terms_days?: number;
          support_email?: string;
          billing_email?: string;
          address_line1?: string;
          address_city?: string;
          address_state?: string;
          address_country?: string;
          address_pincode?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
      };
      audit_logs: {
        Row: {
          id: string;
          actor_id: string | null;
          actor_email: string;
          action: string;
          entity_type: string;
          entity_id: string | null;
          ip_address: string | null;
          user_agent: string | null;
          metadata: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          actor_id?: string | null;
          actor_email: string;
          action: string;
          entity_type: string;
          entity_id?: string | null;
          ip_address?: string | null;
          user_agent?: string | null;
          metadata?: Json | null;
          created_at?: string;
        };
        Update: never; // Audit logs are strictly immutable
      };
      security_events: {
        Row: {
          id: string;
          user_id: string | null;
          event_type: "LOGIN_SUCCESS" | "LOGIN_FAILED" | "MFA_CHALLENGE" | "MFA_SUCCESS" | "MFA_FAILED" | "STEP_UP_EXPIRED" | "LOGOUT";
          ip_address: string | null;
          user_agent: string | null;
          details: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          event_type: "LOGIN_SUCCESS" | "LOGIN_FAILED" | "MFA_CHALLENGE" | "MFA_SUCCESS" | "MFA_FAILED" | "STEP_UP_EXPIRED" | "LOGOUT";
          ip_address?: string | null;
          user_agent?: string | null;
          details?: Json | null;
          created_at?: string;
        };
        Update: never;
      };
      notification_preferences: {
        Row: {
          id: string;
          user_id: string;
          email_invoice_paid: boolean;
          email_invoice_overdue: boolean;
          email_large_expense: boolean;
          email_new_inquiry: boolean;
          email_lead_assigned: boolean;
          weekly_digest: boolean;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          email_invoice_paid?: boolean;
          email_invoice_overdue?: boolean;
          email_large_expense?: boolean;
          email_new_inquiry?: boolean;
          email_lead_assigned?: boolean;
          weekly_digest?: boolean;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          email_invoice_paid?: boolean;
          email_invoice_overdue?: boolean;
          email_large_expense?: boolean;
          email_new_inquiry?: boolean;
          email_lead_assigned?: boolean;
          weekly_digest?: boolean;
          updated_at?: string;
        };
      };
      customers: {
        Row: {
          id: string;
          code: string;
          company_name: string;
          contact_person: string;
          phone: string;
          email: string;
          billing_address: string;
          gstin: string | null;
          business_division: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";
          status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          code?: string;
          company_name: string;
          contact_person: string;
          phone: string;
          email: string;
          billing_address: string;
          gstin?: string | null;
          business_division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";
          status?: "ACTIVE" | "INACTIVE" | "ARCHIVED";
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          code?: string;
          company_name?: string;
          contact_person?: string;
          phone?: string;
          email?: string;
          billing_address?: string;
          gstin?: string | null;
          business_division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";
          status?: "ACTIVE" | "INACTIVE" | "ARCHIVED";
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      customer_business_divisions: {
        Row: {
          customer_id: string;
          division_code: "WEB_DEV" | "DIGITAL_MKT";
        };
        Insert: {
          customer_id: string;
          division_code: "WEB_DEV" | "DIGITAL_MKT";
        };
        Update: {
          customer_id?: string;
          division_code?: "WEB_DEV" | "DIGITAL_MKT";
        };
      };
      services: {
        Row: {
          id: string;
          code: string;
          name: string;
          description: string | null;
          business_division: "WEB_DEV" | "DIGITAL_MKT";
          default_price_paise: number;
          default_timeline: "ONE_TIME" | "WEEKLY" | "MONTHLY" | "YEARLY";
          status: "ACTIVE" | "ARCHIVED";
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          code?: string;
          name: string;
          description?: string | null;
          business_division: "WEB_DEV" | "DIGITAL_MKT";
          default_price_paise: number;
          default_timeline: "ONE_TIME" | "WEEKLY" | "MONTHLY" | "YEARLY";
          status?: "ACTIVE" | "ARCHIVED";
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          code?: string;
          name?: string;
          description?: string | null;
          business_division?: "WEB_DEV" | "DIGITAL_MKT";
          default_price_paise?: number;
          default_timeline?: "ONE_TIME" | "WEEKLY" | "MONTHLY" | "YEARLY";
          status?: "ACTIVE" | "ARCHIVED";
          created_at?: string;
          updated_at?: string;
        };
      };
      service_billing_timelines: {
        Row: {
          id: string;
          service_id: string;
          timeline: "ONE_TIME" | "WEEKLY" | "MONTHLY" | "YEARLY";
          price_paise: number;
        };
        Insert: {
          id?: string;
          service_id: string;
          timeline: "ONE_TIME" | "WEEKLY" | "MONTHLY" | "YEARLY";
          price_paise: number;
        };
        Update: {
          id?: string;
          service_id?: string;
          timeline?: "ONE_TIME" | "WEEKLY" | "MONTHLY" | "YEARLY";
          price_paise?: number;
        };
      };
      workers: {
        Row: {
          id: string;
          code: string;
          full_name: string;
          phone: string;
          email: string;
          address: string | null;
          joining_date: string;
          designation: string;
          engagement_type: "FULL_TIME" | "CONTRACT" | "PART_TIME" | "INTERN";
          status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          code?: string;
          full_name: string;
          phone: string;
          email: string;
          address?: string | null;
          joining_date: string;
          designation: string;
          engagement_type?: "FULL_TIME" | "CONTRACT" | "PART_TIME" | "INTERN";
          status?: "ACTIVE" | "INACTIVE" | "ARCHIVED";
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          code?: string;
          full_name?: string;
          phone?: string;
          email?: string;
          address?: string | null;
          joining_date?: string;
          designation?: string;
          engagement_type?: "FULL_TIME" | "CONTRACT" | "PART_TIME" | "INTERN";
          status?: "ACTIVE" | "INACTIVE" | "ARCHIVED";
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      worker_compensation: {
        Row: {
          id: string;
          worker_id: string;
          monthly_salary_paise: number;
          project_rate_paise: number;
          incentive_percentage: number;
          payout_method: string | null;
          payout_details: Json | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          worker_id: string;
          monthly_salary_paise?: number;
          project_rate_paise?: number;
          incentive_percentage?: number;
          payout_method?: string | null;
          payout_details?: Json | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          worker_id?: string;
          monthly_salary_paise?: number;
          project_rate_paise?: number;
          incentive_percentage?: number;
          payout_method?: string | null;
          payout_details?: Json | null;
          updated_at?: string;
        };
      };
      projects: {
        Row: {
          id: string;
          code: string;
          name: string;
          customer_id: string;
          business_division: "WEB_DEV" | "DIGITAL_MKT";
          description: string | null;
          start_date: string;
          expected_completion_date: string;
          actual_completion_date: string | null;
          status: "PLANNED" | "IN_PROGRESS" | "ON_HOLD" | "COMPLETED" | "CANCELLED";
          agreed_value_paise: number;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          code?: string;
          name: string;
          customer_id: string;
          business_division: "WEB_DEV" | "DIGITAL_MKT";
          description?: string | null;
          start_date: string;
          expected_completion_date: string;
          actual_completion_date?: string | null;
          status?: "PLANNED" | "IN_PROGRESS" | "ON_HOLD" | "COMPLETED" | "CANCELLED";
          agreed_value_paise?: number;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          code?: string;
          name?: string;
          customer_id?: string;
          business_division?: "WEB_DEV" | "DIGITAL_MKT";
          description?: string | null;
          start_date?: string;
          expected_completion_date?: string;
          actual_completion_date?: string | null;
          status?: "PLANNED" | "IN_PROGRESS" | "ON_HOLD" | "COMPLETED" | "CANCELLED";
          agreed_value_paise?: number;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      project_services: {
        Row: {
          id: string;
          project_id: string;
          service_id: string;
          agreed_rate_paise: number;
          quantity: number;
          billing_timeline: string;
          subtotal_paise: number;
        };
        Insert: {
          id?: string;
          project_id: string;
          service_id: string;
          agreed_rate_paise: number;
          quantity?: number;
          billing_timeline: string;
          subtotal_paise: number;
        };
        Update: {
          id?: string;
          project_id?: string;
          service_id?: string;
          agreed_rate_paise?: number;
          quantity?: number;
          billing_timeline?: string;
          subtotal_paise?: number;
        };
      };
      project_assignments: {
        Row: {
          project_id: string;
          worker_id: string;
          role: string;
          assigned_at: string;
        };
        Insert: {
          project_id: string;
          worker_id: string;
          role?: string;
          assigned_at?: string;
        };
        Update: {
          project_id?: string;
          worker_id?: string;
          role?: string;
          assigned_at?: string;
        };
      };
      project_milestones: {
        Row: {
          id: string;
          project_id: string;
          title: string;
          target_date: string;
          status: "PENDING" | "IN_PROGRESS" | "COMPLETED";
          created_at: string;
        };
        Insert: {
          id?: string;
          project_id: string;
          title: string;
          target_date: string;
          status?: "PENDING" | "IN_PROGRESS" | "COMPLETED";
          created_at?: string;
        };
        Update: {
          id?: string;
          project_id?: string;
          title?: string;
          target_date?: string;
          status?: "PENDING" | "IN_PROGRESS" | "COMPLETED";
          created_at?: string;
        };
      };
      invoices: {
        Row: {
          id: string;
          invoice_number: string;
          customer_id: string;
          business_division: "WEB_DEV" | "DIGITAL_MKT";
          invoice_type: "TAX_INVOICE" | "ADVANCE_INVOICE" | "CREDIT" | "EMI";
          status: "DRAFT" | "PENDING" | "PART_PAID" | "PAID" | "OVERDUE" | "CANCELLED" | "REFUNDED";
          subtotal_paise: number;
          discount_type: "FLAT_RUPEE" | "PERCENTAGE" | null;
          discount_value: number;
          discount_paise: number;
          gst_enabled: boolean;
          gst_type: "INTRA_STATE" | "INTER_STATE" | null;
          gst_rate_percent: number;
          cgst_paise: number;
          sgst_paise: number;
          igst_paise: number;
          total_tax_paise: number;
          total_paise: number;
          paid_paise: number;
          balance_paise: number;
          issue_date: string;
          due_date: string;
          payment_mode: string | null;
          split_details: Json;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          invoice_number: string;
          customer_id: string;
          business_division: "WEB_DEV" | "DIGITAL_MKT";
          invoice_type: "TAX_INVOICE" | "ADVANCE_INVOICE" | "CREDIT" | "EMI";
          status?: "DRAFT" | "PENDING" | "PART_PAID" | "PAID" | "OVERDUE" | "CANCELLED" | "REFUNDED";
          subtotal_paise?: number;
          discount_type?: "FLAT_RUPEE" | "PERCENTAGE" | null;
          discount_value?: number;
          discount_paise?: number;
          gst_enabled?: boolean;
          gst_type?: "INTRA_STATE" | "INTER_STATE" | null;
          gst_rate_percent?: number;
          cgst_paise?: number;
          sgst_paise?: number;
          igst_paise?: number;
          total_tax_paise?: number;
          total_paise?: number;
          paid_paise?: number;
          balance_paise?: number;
          issue_date?: string;
          due_date: string;
          payment_mode?: string | null;
          split_details?: Json;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          invoice_number?: string;
          customer_id?: string;
          business_division?: "WEB_DEV" | "DIGITAL_MKT";
          invoice_type?: "TAX_INVOICE" | "ADVANCE_INVOICE" | "CREDIT" | "EMI";
          status?: "DRAFT" | "PENDING" | "PART_PAID" | "PAID" | "OVERDUE" | "CANCELLED" | "REFUNDED";
          subtotal_paise?: number;
          discount_type?: "FLAT_RUPEE" | "PERCENTAGE" | null;
          discount_value?: number;
          discount_paise?: number;
          gst_enabled?: boolean;
          gst_type?: "INTRA_STATE" | "INTER_STATE" | null;
          gst_rate_percent?: number;
          cgst_paise?: number;
          sgst_paise?: number;
          igst_paise?: number;
          total_tax_paise?: number;
          total_paise?: number;
          paid_paise?: number;
          balance_paise?: number;
          issue_date?: string;
          due_date?: string;
          payment_mode?: string | null;
          split_details?: Json;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      invoice_items: {
        Row: {
          id: string;
          invoice_id: string;
          service_id: string | null;
          description: string;
          rate_paise: number;
          quantity: number;
          billing_timeline: "ONE_TIME" | "WEEKLY" | "MONTHLY" | "YEARLY";
          start_date: string | null;
          end_date: string | null;
          amount_paise: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          invoice_id: string;
          service_id?: string | null;
          description: string;
          rate_paise: number;
          quantity?: number;
          billing_timeline: "ONE_TIME" | "WEEKLY" | "MONTHLY" | "YEARLY";
          start_date?: string | null;
          end_date?: string | null;
          amount_paise: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          invoice_id?: string;
          service_id?: string | null;
          description?: string;
          rate_paise?: number;
          quantity?: number;
          billing_timeline?: "ONE_TIME" | "WEEKLY" | "MONTHLY" | "YEARLY";
          start_date?: string | null;
          end_date?: string | null;
          amount_paise?: number;
          created_at?: string;
        };
      };
      payments: {
        Row: {
          id: string;
          payment_number: string;
          invoice_id: string | null;
          customer_id: string;
          business_division: "WEB_DEV" | "DIGITAL_MKT";
          amount_paise: number;
          payment_mode: "CASH" | "CARD" | "UPI_QR" | "BANK_TRANSFER" | "CHEQUE";
          payment_date: string;
          reference_note: string | null;
          allocation_type: "DIRECT_INVOICE" | "ADVANCE_DEPOSIT" | "ADVANCE_SETTLEMENT" | "CREDIT_INSTALLMENT" | "EMI_INSTALLMENT";
          created_at: string;
        };
        Insert: {
          id?: string;
          payment_number: string;
          invoice_id?: string | null;
          customer_id: string;
          business_division: "WEB_DEV" | "DIGITAL_MKT";
          amount_paise: number;
          payment_mode: "CASH" | "CARD" | "UPI_QR" | "BANK_TRANSFER" | "CHEQUE";
          payment_date?: string;
          reference_note?: string | null;
          allocation_type: "DIRECT_INVOICE" | "ADVANCE_DEPOSIT" | "ADVANCE_SETTLEMENT" | "CREDIT_INSTALLMENT" | "EMI_INSTALLMENT";
          created_at?: string;
        };
        Update: {
          id?: string;
          payment_number?: string;
          invoice_id?: string | null;
          customer_id?: string;
          business_division?: "WEB_DEV" | "DIGITAL_MKT";
          amount_paise?: number;
          payment_mode?: "CASH" | "CARD" | "UPI_QR" | "BANK_TRANSFER" | "CHEQUE";
          payment_date?: string;
          reference_note?: string | null;
          allocation_type?: "DIRECT_INVOICE" | "ADVANCE_DEPOSIT" | "ADVANCE_SETTLEMENT" | "CREDIT_INSTALLMENT" | "EMI_INSTALLMENT";
          created_at?: string;
        };
      };
      advance_orders: {
        Row: {
          id: string;
          advance_number: string;
          customer_id: string;
          invoice_id: string | null;
          business_division: "WEB_DEV" | "DIGITAL_MKT";
          total_order_value_paise: number;
          received_paise: number;
          balance_paise: number;
          status: "OPEN" | "PARTLY_PAID" | "SETTLED";
          next_due_date: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          advance_number: string;
          customer_id: string;
          invoice_id?: string | null;
          business_division: "WEB_DEV" | "DIGITAL_MKT";
          total_order_value_paise: number;
          received_paise?: number;
          balance_paise?: number;
          status?: "OPEN" | "PARTLY_PAID" | "SETTLED";
          next_due_date?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          advance_number?: string;
          customer_id?: string;
          invoice_id?: string | null;
          business_division?: "WEB_DEV" | "DIGITAL_MKT";
          total_order_value_paise?: number;
          received_paise?: number;
          balance_paise?: number;
          status?: "OPEN" | "PARTLY_PAID" | "SETTLED";
          next_due_date?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      company_expenses: {
        Row: {
          id: string;
          expense_number: string;
          category: string;
          business_division: "WEB_DEV" | "DIGITAL_MKT" | "SHARED";
          vendor_name: string;
          amount_paise: number;
          payment_mode: string;
          expense_date: string;
          is_recurring: boolean;
          recurring_frequency: string | null;
          bill_url: string | null;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          expense_number: string;
          category: string;
          business_division: "WEB_DEV" | "DIGITAL_MKT" | "SHARED";
          vendor_name: string;
          amount_paise: number;
          payment_mode: string;
          expense_date?: string;
          is_recurring?: boolean;
          recurring_frequency?: string | null;
          bill_url?: string | null;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          expense_number?: string;
          category?: string;
          business_division?: "WEB_DEV" | "DIGITAL_MKT" | "SHARED";
          vendor_name?: string;
          amount_paise?: number;
          payment_mode?: string;
          expense_date?: string;
          is_recurring?: boolean;
          recurring_frequency?: string | null;
          bill_url?: string | null;
          notes?: string | null;
          created_at?: string;
        };
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      admin_role: "SUPER_ADMIN" | "FINANCE_ADMIN" | "OPS_ADMIN";
      business_division_code: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";
      security_event_type:
        | "LOGIN_SUCCESS"
        | "LOGIN_FAILED"
        | "MFA_CHALLENGE"
        | "MFA_SUCCESS"
        | "MFA_FAILED"
        | "STEP_UP_EXPIRED"
        | "LOGOUT";
    };
  };
}
