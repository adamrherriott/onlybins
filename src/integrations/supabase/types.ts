export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
      bins: {
        Row: {
          caption: string | null;
          category: Database["public"]["Enums"]["bin_category"];
          city: string;
          country: string;
          created_at: string;
          id: string;
          image_width: number | null;
          image_height: number | null;
          image_path: string;
          moderation_status: Database["public"]["Enums"]["moderation_status"];
          owner_id: string;
          title: string;
          updated_at: string;
        };
        Insert: {
          caption?: string | null;
          category: Database["public"]["Enums"]["bin_category"];
          city: string;
          country: string;
          created_at?: string;
          id?: string;
          image_width?: number | null;
          image_height?: number | null;
          image_path: string;
          moderation_status?: Database["public"]["Enums"]["moderation_status"];
          owner_id: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          caption?: string | null;
          category?: Database["public"]["Enums"]["bin_category"];
          city?: string;
          country?: string;
          created_at?: string;
          id?: string;
          image_width?: number | null;
          image_height?: number | null;
          image_path?: string;
          moderation_status?: Database["public"]["Enums"]["moderation_status"];
          owner_id?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "bins_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      leaderboard_snapshots: {
        Row: {
          bin_id: string | null;
          created_at: string;
          id: string;
          period_end: string;
          period_start: string;
          period_type: string;
          positive_votes: number;
          rank: number;
          score: number;
          total_votes: number;
        };
        Insert: {
          bin_id?: string | null;
          created_at?: string;
          id?: string;
          period_end: string;
          period_start: string;
          period_type: string;
          positive_votes?: number;
          rank: number;
          score?: number;
          total_votes?: number;
        };
        Update: {
          bin_id?: string | null;
          created_at?: string;
          id?: string;
          period_end?: string;
          period_start?: string;
          period_type?: string;
          positive_votes?: number;
          rank?: number;
          score?: number;
          total_votes?: number;
        };
        Relationships: [
          {
            foreignKeyName: "leaderboard_snapshots_bin_id_fkey";
            columns: ["bin_id"];
            isOneToOne: false;
            referencedRelation: "bins";
            referencedColumns: ["id"];
          },
        ];
      };
      moderation_actions: {
        Row: {
          action: string;
          administrator_id: string;
          bin_id: string | null;
          created_at: string;
          id: string;
          new_status: Database["public"]["Enums"]["moderation_status"] | null;
          previous_status: Database["public"]["Enums"]["moderation_status"] | null;
          reason: string | null;
        };
        Insert: {
          action: string;
          administrator_id: string;
          bin_id?: string | null;
          created_at?: string;
          id?: string;
          new_status?: Database["public"]["Enums"]["moderation_status"] | null;
          previous_status?: Database["public"]["Enums"]["moderation_status"] | null;
          reason?: string | null;
        };
        Update: {
          action?: string;
          administrator_id?: string;
          bin_id?: string | null;
          created_at?: string;
          id?: string;
          new_status?: Database["public"]["Enums"]["moderation_status"] | null;
          previous_status?: Database["public"]["Enums"]["moderation_status"] | null;
          reason?: string | null;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          display_name: string | null;
          id: string;
          updated_at: string;
          username: string;
        };
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          display_name?: string | null;
          id: string;
          updated_at?: string;
          username: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          display_name?: string | null;
          id?: string;
          updated_at?: string;
          username?: string;
        };
        Relationships: [];
      };
      reports: {
        Row: {
          bin_id: string;
          created_at: string;
          id: string;
          reason: string;
          reporter_id: string;
          status: Database["public"]["Enums"]["report_status"];
        };
        Insert: {
          bin_id: string;
          created_at?: string;
          id?: string;
          reason: string;
          reporter_id: string;
          status?: Database["public"]["Enums"]["report_status"];
        };
        Update: {
          bin_id?: string;
          created_at?: string;
          id?: string;
          reason?: string;
          reporter_id?: string;
          status?: Database["public"]["Enums"]["report_status"];
        };
        Relationships: [
          {
            foreignKeyName: "reports_bin_id_fkey";
            columns: ["bin_id"];
            isOneToOne: false;
            referencedRelation: "bins";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_reporter_id_fkey";
            columns: ["reporter_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      user_roles: {
        Row: {
          created_at: string;
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
      votes: {
        Row: {
          bin_id: string;
          created_at: string;
          decision: Database["public"]["Enums"]["vote_decision"];
          id: string;
          voter_id: string;
        };
        Insert: {
          bin_id: string;
          created_at?: string;
          decision: Database["public"]["Enums"]["vote_decision"];
          id?: string;
          voter_id: string;
        };
        Update: {
          bin_id?: string;
          created_at?: string;
          decision?: Database["public"]["Enums"]["vote_decision"];
          id?: string;
          voter_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "votes_bin_id_fkey";
            columns: ["bin_id"];
            isOneToOne: false;
            referencedRelation: "bins";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "votes_voter_id_fkey";
            columns: ["voter_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      voting_rules: {
        Row: {
          allow_self_voting: boolean;
          id: boolean;
          updated_at: string;
        };
        Insert: {
          allow_self_voting?: boolean;
          id?: boolean;
          updated_at?: string;
        };
        Update: {
          allow_self_voting?: boolean;
          id?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      binboard_loves: {
        Args: { _period?: string };
        Returns: {
          bin_id: string;
          city: string;
          country: string;
          image_path: string;
          love_count: number;
          rank: number;
          title: string;
        }[];
      };
      discover_unvoted: {
        Args: never;
        Returns: {
          caption: string | null;
          category: Database["public"]["Enums"]["bin_category"];
          city: string;
          country: string;
          created_at: string;
          id: string;
          image_path: string;
          moderation_status: Database["public"]["Enums"]["moderation_status"];
          owner_id: string;
          title: string;
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "bins";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
      onlybins_admin_bins: {
        Args: {
          _search: string;
          _category: string | null;
          _status: string | null;
          _from: string | null;
          _through: string | null;
          _sort: string;
          _page: number;
        };
        Returns: Json;
      };
      onlybins_admin_details: { Args: { section: string }; Returns: Json };
      onlybins_admin_overview: { Args: never; Returns: Json };
      moderate_bin: {
        Args: { _action: string; _bin_id: string; _reason?: string };
        Returns: undefined;
      };
      username_available: { Args: { _username: string }; Returns: boolean };
    };
    Enums: {
      app_role: "admin";
      bin_category:
        | "general_waste"
        | "food_waste"
        | "recycling"
        | "multi_stream"
        | "unusual_other"
        | "bin_stores"
        | "reverse_vending_machines"
        | "bin_truck"
        | "bring_banks";
      moderation_status: "pending" | "approved" | "rejected" | "hidden";
      report_status: "open" | "resolved" | "dismissed";
      vote_decision: "love" | "pass";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin"],
      bin_category: [
        "general_waste",
        "food_waste",
        "recycling",
        "multi_stream",
        "unusual_other",
        "bin_stores",
        "reverse_vending_machines",
        "bin_truck",
        "bring_banks",
      ],
      moderation_status: ["pending", "approved", "rejected", "hidden"],
      report_status: ["open", "resolved", "dismissed"],
      vote_decision: ["love", "pass"],
    },
  },
} as const;
