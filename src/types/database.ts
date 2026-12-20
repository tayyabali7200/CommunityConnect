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
    PostgrestVersion: "17.2"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      communities: {
        Row: {
          admin_id: string
          created_at: string
          description: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          created_at?: string
          description?: string | null
          id?: string
          name: string
        }
        Update: {
          admin_id?: string
          created_at?: string
          description?: string | null
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "communities_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      community_invites: {
        Row: {
          code: string
          community_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          community_id: string
        }
        Update: {
          code?: string
          community_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_invites_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: true
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
        ]
      }
      join_attempts: {
        Row: {
          attempted_at: string
          id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempted_at?: string
          id?: never
          user_id: string
        }
        Update: {
          attempted_at?: string
          id?: never
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "join_attempts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      memberships: {
        Row: {
          community_id: string
          created_at: string
          role: Database["public"]["Enums"]["member_role"]
          status: Database["public"]["Enums"]["member_status"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          community_id: string
          created_at?: string
          role: Database["public"]["Enums"]["member_role"]
          status: Database["public"]["Enums"]["member_status"]
          user_id: string
        }
        Update: {
          community_id?: string
          created_at?: string
          role?: Database["public"]["Enums"]["member_role"]
          status?: Database["public"]["Enums"]["member_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "memberships_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          community_id: string
          created_at: string
          id: string
          message: string
          post_id: string | null
          read_at: string | null
          type: Database["public"]["Enums"]["notification_type"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          community_id: string
          created_at?: string
          id?: string
          message: string
          post_id?: string | null
          read_at?: string | null
          type: Database["public"]["Enums"]["notification_type"]
          user_id: string
        }
        Update: {
          community_id?: string
          created_at?: string
          id?: string
          message?: string
          post_id?: string | null
          read_at?: string | null
          type?: Database["public"]["Enums"]["notification_type"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      post_authors: {
        Row: {
          author_id: string
          post_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          post_id: string
        }
        Update: {
          author_id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_authors_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_authors_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: true
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_updates: {
        Row: {
          admin_id: string
          community_id: string
          created_at: string
          id: string
          new_status: Database["public"]["Enums"]["post_status"]
          note: string | null
          post_id: string
          resolution_photo_path: string | null
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          community_id: string
          created_at?: string
          id?: string
          new_status: Database["public"]["Enums"]["post_status"]
          note?: string | null
          post_id: string
          resolution_photo_path?: string | null
        }
        Update: {
          admin_id?: string
          community_id?: string
          created_at?: string
          id?: string
          new_status?: Database["public"]["Enums"]["post_status"]
          note?: string | null
          post_id?: string
          resolution_photo_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "post_updates_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_updates_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_updates_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          body: string
          category: Database["public"]["Enums"]["post_category"]
          community_id: string
          created_at: string
          custom_category: string | null
          id: string
          is_anonymous: boolean
          photo_path: string | null
          resolved_at: string | null
          score: number
          status: Database["public"]["Enums"]["post_status"]
          urgency: Database["public"]["Enums"]["urgency_level"] | null
        }
        ComputedFields: never
        Insert: {
          body: string
          category: Database["public"]["Enums"]["post_category"]
          community_id: string
          created_at?: string
          custom_category?: string | null
          id?: string
          is_anonymous?: boolean
          photo_path?: string | null
          resolved_at?: string | null
          score?: number
          status?: Database["public"]["Enums"]["post_status"]
          urgency?: Database["public"]["Enums"]["urgency_level"] | null
        }
        Update: {
          body?: string
          category?: Database["public"]["Enums"]["post_category"]
          community_id?: string
          created_at?: string
          custom_category?: string | null
          id?: string
          is_anonymous?: boolean
          photo_path?: string | null
          resolved_at?: string | null
          score?: number
          status?: Database["public"]["Enums"]["post_status"]
          urgency?: Database["public"]["Enums"]["urgency_level"] | null
        }
        Relationships: [
          {
            foreignKeyName: "posts_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
        }
        Relationships: []
      }
      votes: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
          value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
          value: number
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "votes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_delete_post: { Args: { p_post_id: string }; Returns: string[] }
      admin_regenerate_invite_code: {
        Args: { p_community_id: string }
        Returns: string
      }
      admin_update_post: {
        Args: {
          p_clear_urgency?: boolean
          p_new_status: Database["public"]["Enums"]["post_status"]
          p_note?: string
          p_post_id: string
          p_resolution_photo_path?: string
          p_urgency?: Database["public"]["Enums"]["urgency_level"]
        }
        Returns: string
      }
      approve_member: {
        Args: { p_community_id: string; p_user_id: string }
        Returns: undefined
      }
      cast_vote: {
        Args: { p_post_id: string; p_value: number }
        Returns: {
          my_vote: number
          score: number
        }[]
      }
      create_community: {
        Args: { p_description?: string; p_name: string }
        Returns: string
      }
      create_post: {
        Args: {
          p_body: string
          p_category: Database["public"]["Enums"]["post_category"]
          p_community_id: string
          p_custom_category?: string
          p_is_anonymous?: boolean
          p_photo_path?: string
        }
        Returns: string
      }
      get_admin_post: {
        Args: { p_post_id: string }
        Returns: {
          author_email: string
          author_id: string
          author_name: string
          body: string
          category: Database["public"]["Enums"]["post_category"]
          created_at: string
          custom_category: string
          id: string
          is_anonymous: boolean
          photo_path: string
          score: number
          status: Database["public"]["Enums"]["post_status"]
          urgency: Database["public"]["Enums"]["urgency_level"]
        }[]
      }
      get_admin_queue: {
        Args: {
          p_community_id: string
          p_filter?: string
          p_limit?: number
          p_offset?: number
        }
        Returns: {
          author_email: string
          author_id: string
          author_name: string
          body: string
          category: Database["public"]["Enums"]["post_category"]
          created_at: string
          custom_category: string
          id: string
          is_anonymous: boolean
          photo_path: string
          score: number
          status: Database["public"]["Enums"]["post_status"]
          urgency: Database["public"]["Enums"]["urgency_level"]
        }[]
      }
      get_community_stats: {
        Args: { p_community_id: string }
        Returns: {
          avg_resolution_hours: number
          resolved_count: number
          resolved_percent: number
          total_issues: number
        }[]
      }
      get_community_updates: {
        Args: { p_community_id: string; p_limit?: number; p_offset?: number }
        Returns: {
          created_at: string
          new_status: Database["public"]["Enums"]["post_status"]
          note: string
          post_category: Database["public"]["Enums"]["post_category"]
          post_custom_category: string
          post_id: string
          post_photo_path: string
          post_snippet: string
          resolution_photo_path: string
          update_id: string
        }[]
      }
      get_feed: {
        Args: {
          p_category?: Database["public"]["Enums"]["post_category"]
          p_community_id: string
          p_limit?: number
          p_offset?: number
          p_sort?: string
        }
        Returns: {
          author_name: string
          body: string
          category: Database["public"]["Enums"]["post_category"]
          community_id: string
          created_at: string
          custom_category: string
          id: string
          is_anonymous: boolean
          is_mine: boolean
          my_vote: number
          photo_path: string
          score: number
          status: Database["public"]["Enums"]["post_status"]
          urgency: Database["public"]["Enums"]["urgency_level"]
        }[]
      }
      get_members: {
        Args: { p_community_id: string }
        Returns: {
          created_at: string
          email: string
          full_name: string
          role: Database["public"]["Enums"]["member_role"]
          status: Database["public"]["Enums"]["member_status"]
          user_id: string
        }[]
      }
      get_notifications: {
        Args: { p_limit?: number; p_offset?: number }
        Returns: {
          community_id: string
          community_name: string
          created_at: string
          id: string
          message: string
          post_id: string
          read_at: string
          type: Database["public"]["Enums"]["notification_type"]
        }[]
      }
      get_post: {
        Args: { p_post_id: string }
        Returns: {
          author_name: string
          body: string
          category: Database["public"]["Enums"]["post_category"]
          community_id: string
          created_at: string
          custom_category: string
          id: string
          is_anonymous: boolean
          is_mine: boolean
          my_vote: number
          photo_path: string
          score: number
          status: Database["public"]["Enums"]["post_status"]
          urgency: Database["public"]["Enums"]["urgency_level"]
        }[]
      }
      get_post_updates: {
        Args: { p_post_id: string }
        Returns: {
          admin_name: string
          created_at: string
          id: string
          new_status: Database["public"]["Enums"]["post_status"]
          note: string
          resolution_photo_path: string
        }[]
      }
      get_unread_count: { Args: Record<PropertyKey, never>; Returns: number }
      is_active_member: { Args: { cid: string }; Returns: boolean }
      is_community_admin: { Args: { cid: string }; Returns: boolean }
      join_by_code: { Args: { p_code: string }; Returns: string }
      mark_all_notifications_read: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      mark_notification_read: { Args: { p_id: string }; Returns: undefined }
      remove_member: {
        Args: { p_community_id: string; p_user_id: string }
        Returns: undefined
      }
      request_to_join: { Args: { p_community_id: string }; Returns: undefined }
      search_communities: {
        Args: { p_query: string }
        Returns: {
          description: string
          id: string
          name: string
        }[]
      }
    }
    Enums: {
      member_role: "admin" | "member"
      member_status: "pending" | "active"
      notification_type:
        | "status_changed"
        | "admin_response"
        | "membership_approved"
        | "membership_removed"
      post_category:
        | "water_power"
        | "security"
        | "cleanliness"
        | "infrastructure"
        | "general"
      post_status:
        | "pending"
        | "under_review"
        | "in_progress"
        | "resolved"
        | "rejected"
      urgency_level: "low" | "medium" | "high"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      member_role: ["admin", "member"],
      member_status: ["pending", "active"],
      notification_type: [
        "status_changed",
        "admin_response",
        "membership_approved",
        "membership_removed",
      ],
      post_category: [
        "water_power",
        "security",
        "cleanliness",
        "infrastructure",
        "general",
      ],
      post_status: [
        "pending",
        "under_review",
        "in_progress",
        "resolved",
        "rejected",
      ],
      urgency_level: ["low", "medium", "high"],
    },
  },
} as const
