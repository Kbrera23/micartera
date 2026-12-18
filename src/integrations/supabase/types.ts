export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      backup_20261214_expenses: {
        Row: {
          amount: number | null
          bank: Database["public"]["Enums"]["bank_type"] | null
          category_id: string | null
          created_at: string | null
          frequency: string | null
          id: string | null
          is_payment_record: boolean | null
          is_recurring: boolean | null
          last_payment_date: string | null
          name: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          bank?: Database["public"]["Enums"]["bank_type"] | null
          category_id?: string | null
          created_at?: string | null
          frequency?: string | null
          id?: string | null
          is_payment_record?: boolean | null
          is_recurring?: boolean | null
          last_payment_date?: string | null
          name?: string | null
          user_id?: string | null
        }
        Update: {
          amount?: number | null
          bank?: Database["public"]["Enums"]["bank_type"] | null
          category_id?: string | null
          created_at?: string | null
          frequency?: string | null
          id?: string | null
          is_payment_record?: boolean | null
          is_recurring?: boolean | null
          last_payment_date?: string | null
          name?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      backup_20261214_incomes: {
        Row: {
          amount: number | null
          concepto: string | null
          created_at: string | null
          fecha: string | null
          id: string | null
          tipo: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          concepto?: string | null
          created_at?: string | null
          fecha?: string | null
          id?: string | null
          tipo?: string | null
          user_id?: string | null
        }
        Update: {
          amount?: number | null
          concepto?: string | null
          created_at?: string | null
          fecha?: string | null
          id?: string | null
          tipo?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      bank_connections: {
        Row: {
          accounts: NonNullable<Json>
          aspsp_country: string
          aspsp_name: string
          bank: string
          created_at: string
          id: string
          last_error: string | null
          last_sync_at: string | null
          session_id: string | null
          state: string | null
          status: string
          updated_at: string
          user_id: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          accounts?: NonNullable<Json>
          aspsp_country?: string
          aspsp_name: string
          bank: string
          created_at?: string
          id?: string
          last_error?: string | null
          last_sync_at?: string | null
          session_id?: string | null
          state?: string | null
          status?: string
          updated_at?: string
          user_id: string
          valid_until?: string | null
        }
        Update: {
          accounts?: NonNullable<Json>
          aspsp_country?: string
          aspsp_name?: string
          bank?: string
          created_at?: string
          id?: string
          last_error?: string | null
          last_sync_at?: string | null
          session_id?: string | null
          state?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          valid_until?: string | null
        }
        Relationships: []
      }
      bank_transactions: {
        Row: {
          account_uid: string | null
          amount: number
          bank: string
          booking_date: string
          categoria: string | null
          clase: string | null
          concepto: string
          connection_id: string | null
          created_at: string
          currency: string
          external_id: string
          id: string
          procesado_at: string | null
          raw: Json | null
          reviewed: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_uid?: string | null
          amount: number
          bank: string
          booking_date: string
          categoria?: string | null
          clase?: string | null
          concepto?: string
          connection_id?: string | null
          created_at?: string
          currency?: string
          external_id: string
          id?: string
          procesado_at?: string | null
          raw?: Json | null
          reviewed?: boolean
          user_id: string
        }
        Update: {
          account_uid?: string | null
          amount?: number
          bank?: string
          booking_date?: string
          categoria?: string | null
          clase?: string | null
          concepto?: string
          connection_id?: string | null
          created_at?: string
          currency?: string
          external_id?: string
          id?: string
          procesado_at?: string | null
          raw?: Json | null
          reviewed?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_transactions_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "bank_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          budget_limit: number
          color: string
          created_at: string
          icon: string
          id: string
          is_default: boolean
          name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          budget_limit?: number
          color?: string
          created_at?: string
          icon?: string
          id?: string
          is_default?: boolean
          name: string
          user_id: string
        }
        Update: {
          budget_limit?: number
          color?: string
          created_at?: string
          icon?: string
          id?: string
          is_default?: boolean
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      category_rules: {
        Row: {
          categoria: string
          comercio: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          categoria: string
          comercio: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          categoria?: string
          comercio?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      charges_log: {
        Row: {
          anio: number
          banco: string
          cantidad: number
          created_at: string
          id: string
          mes: number
          nombre: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          anio: number
          banco: string
          cantidad: number
          created_at?: string
          id?: string
          mes: number
          nombre: string
          user_id: string
        }
        Update: {
          anio?: number
          banco?: string
          cantidad?: number
          created_at?: string
          id?: string
          mes?: number
          nombre?: string
          user_id?: string
        }
        Relationships: []
      }
      expenses: {
        Row: {
          amount: number
          bank: Database["public"]["Enums"]["bank_type"] | null
          bank_transaction_id: string | null
          category_id: string | null
          created_at: string
          frequency: string | null
          id: string
          is_payment_record: boolean | null
          is_recurring: boolean
          last_payment_date: string | null
          name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          bank?: Database["public"]["Enums"]["bank_type"] | null
          bank_transaction_id?: string | null
          category_id?: string | null
          created_at?: string
          frequency?: string | null
          id?: string
          is_payment_record?: boolean | null
          is_recurring?: boolean
          last_payment_date?: string | null
          name: string
          user_id: string
        }
        Update: {
          amount?: number
          bank?: Database["public"]["Enums"]["bank_type"] | null
          bank_transaction_id?: string | null
          category_id?: string | null
          created_at?: string
          frequency?: string | null
          id?: string
          is_payment_record?: boolean | null
          is_recurring?: boolean
          last_payment_date?: string | null
          name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_bank_transaction_id_fkey"
            columns: ["bank_transaction_id"]
            isOneToOne: false
            referencedRelation: "bank_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      fixed_expense_rules: {
        Row: {
          comercio: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comercio: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          comercio?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      incomes: {
        Row: {
          amount: number
          bank_transaction_id: string | null
          concepto: string
          created_at: string
          fecha: string | null
          id: string
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          bank_transaction_id?: string | null
          concepto: string
          created_at?: string
          fecha?: string | null
          id?: string
          tipo?: string
          user_id: string
        }
        Update: {
          amount?: number
          bank_transaction_id?: string | null
          concepto?: string
          created_at?: string
          fecha?: string | null
          id?: string
          tipo?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "incomes_bank_transaction_id_fkey"
            columns: ["bank_transaction_id"]
            isOneToOne: false
            referencedRelation: "bank_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      internal_charges: {
        Row: {
          activa: boolean
          banco: string
          cantidad: number
          created_at: string
          dia_mes: number | null
          frecuencia: string
          id: string
          nombre: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activa?: boolean
          banco: string
          cantidad: number
          created_at?: string
          dia_mes?: number | null
          frecuencia?: string
          id?: string
          nombre: string
          user_id: string
        }
        Update: {
          activa?: boolean
          banco?: string
          cantidad?: number
          created_at?: string
          dia_mes?: number | null
          frecuencia?: string
          id?: string
          nombre?: string
          user_id?: string
        }
        Relationships: []
      }
      monthly_payments_tracking: {
        Row: {
          amount: number
          created_at: string | null
          id: string
          month: number
          paid_date: string
          payment_type: string
          user_id: string
          year: number
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string | null
          id?: string
          month: number
          paid_date: string
          payment_type: string
          user_id: string
          year: number
        }
        Update: {
          amount?: number
          created_at?: string | null
          id?: string
          month?: number
          paid_date?: string
          payment_type?: string
          user_id?: string
          year?: number
        }
        Relationships: []
      }
      monthly_savings: {
        Row: {
          amount: number
          bank: string
          created_at: string
          id: string
          month: number
          note: string | null
          updated_at: string
          user_id: string
          year: number
        }
        ComputedFields: never
        Insert: {
          amount?: number
          bank: string
          created_at?: string
          id?: string
          month: number
          note?: string | null
          updated_at?: string
          user_id: string
          year: number
        }
        Update: {
          amount?: number
          bank?: string
          created_at?: string
          id?: string
          month?: number
          note?: string | null
          updated_at?: string
          user_id?: string
          year?: number
        }
        Relationships: []
      }
      net_worth_snapshots: {
        Row: {
          anio: number
          banco: string
          created_at: string
          id: string
          mes: number
          origen: string
          saldo: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          anio: number
          banco: string
          created_at?: string
          id?: string
          mes: number
          origen?: string
          saldo?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          anio?: number
          banco?: string
          created_at?: string
          id?: string
          mes?: number
          origen?: string
          saldo?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notification_settings: {
        Row: {
          budget_alerts: boolean
          budget_threshold: number
          created_at: string
          daily_reminder: boolean
          daily_reminder_time: string
          goal_reminders: boolean
          id: string
          recurring_alerts: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          budget_alerts?: boolean
          budget_threshold?: number
          created_at?: string
          daily_reminder?: boolean
          daily_reminder_time?: string
          goal_reminders?: boolean
          id?: string
          recurring_alerts?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          budget_alerts?: boolean
          budget_threshold?: number
          created_at?: string
          daily_reminder?: boolean
          daily_reminder_time?: string
          goal_reminders?: boolean
          id?: string
          recurring_alerts?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notification_tokens: {
        Row: {
          created_at: string
          device_info: string | null
          id: string
          last_used_at: string | null
          token: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_info?: string | null
          id?: string
          last_used_at?: string | null
          token: string
          user_id: string
        }
        Update: {
          created_at?: string
          device_info?: string | null
          id?: string
          last_used_at?: string | null
          token?: string
          user_id?: string
        }
        Relationships: []
      }
      pending_imports: {
        Row: {
          created_at: string
          file_name: string | null
          id: string
          movimientos: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name?: string | null
          id?: string
          movimientos: NonNullable<Json>
          user_id: string
        }
        Update: {
          created_at?: string
          file_name?: string | null
          id?: string
          movimientos?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          banco_auto_desde: string | null
          created_at: string
          display_name: string | null
          id: string
          monthly_income: number
          rent: number
          savings_goal: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          banco_auto_desde?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          monthly_income?: number
          rent?: number
          savings_goal?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          banco_auto_desde?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          monthly_income?: number
          rent?: number
          savings_goal?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      purchase_goals: {
        Row: {
          created_at: string
          current_amount: number
          id: string
          name: string
          status: string | null
          target_amount: number
          target_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_amount?: number
          id?: string
          name: string
          status?: string | null
          target_amount: number
          target_date: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_amount?: number
          id?: string
          name?: string
          status?: string | null
          target_amount?: number
          target_date?: string
          user_id?: string
        }
        Relationships: []
      }
      savings_log: {
        Row: {
          anio: number
          cantidad: number
          created_at: string
          destino: string
          id: string
          mes: number
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          anio: number
          cantidad: number
          created_at?: string
          destino: string
          id?: string
          mes: number
          tipo: string
          user_id: string
        }
        Update: {
          anio?: number
          cantidad?: number
          created_at?: string
          destino?: string
          id?: string
          mes?: number
          tipo?: string
          user_id?: string
        }
        Relationships: []
      }
      transfer_rules: {
        Row: {
          activa: boolean
          banco_destino: string
          created_at: string
          etiqueta: string | null
          id: string
          patron_concepto: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activa?: boolean
          banco_destino: string
          created_at?: string
          etiqueta?: string | null
          id?: string
          patron_concepto: string
          user_id: string
        }
        Update: {
          activa?: boolean
          banco_destino?: string
          created_at?: string
          etiqueta?: string | null
          id?: string
          patron_concepto?: string
          user_id?: string
        }
        Relationships: []
      }
      user_banks: {
        Row: {
          bank: Database["public"]["Enums"]["bank_type"]
          created_at: string
          id: string
          initial_balance: number
          is_active: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bank: Database["public"]["Enums"]["bank_type"]
          created_at?: string
          id?: string
          initial_balance?: number
          is_active?: boolean
          user_id: string
        }
        Update: {
          bank?: Database["public"]["Enums"]["bank_type"]
          created_at?: string
          id?: string
          initial_balance?: number
          is_active?: boolean
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      aplicar_movimiento_banco: {
        Args: {
          p_categoria?: string
          p_clase: string
          p_nombre: string
          p_tipo_ingreso?: string
          p_transfer_destino?: string
          p_transfer_tipo?: string
          p_tx: string
        }
        Returns: string
      }
    }
    Enums: {
      bank_type:
        | "santander"
        | "lacaixa"
        | "ing"
        | "revolut"
        | "bbva"
        | "traderepublic"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      bank_type: [
        "santander",
        "lacaixa",
        "ing",
        "revolut",
        "bbva",
        "traderepublic",
      ],
    },
  },
} as const
