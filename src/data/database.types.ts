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
    PostgrestVersion: '14.15'
  }
  public: {
    Tables: {
      account_avatars: {
        Row: {
          avatar_id: string | null
          photo_path: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_id?: string | null
          photo_path?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_id?: string | null
          photo_path?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'account_avatars_avatar_id_fkey'
            columns: ['avatar_id']
            isOneToOne: false
            referencedRelation: 'avatars'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'account_avatars_user_id_fkey'
            columns: ['user_id']
            isOneToOne: true
            referencedRelation: 'player_accounts'
            referencedColumns: ['user_id']
          },
        ]
      }
      avatars: {
        Row: {
          active: boolean
          created_at: string
          display_order: number
          id: string
          image_path: string
          name: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          display_order?: number
          id?: string
          image_path: string
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          display_order?: number
          id?: string
          image_path?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      admins: {
        Row: {
          active: boolean
          created_at: string
          display_name: string | null
          email: string
          role: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          display_name?: string | null
          email: string
          role: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          display_name?: string | null
          email?: string
          role?: string
          updated_at?: string
        }
        Relationships: []
      }
      contact_channels: {
        Row: {
          active: boolean
          display_order: number
          glyph: string | null
          href: string
          id: string
          label: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          display_order?: number
          glyph?: string | null
          href: string
          id?: string
          label: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          display_order?: number
          glyph?: string | null
          href?: string
          id?: string
          label?: string
          updated_at?: string
        }
        Relationships: []
      }
      competitions: {
        Row: {
          active: boolean
          created_at: string
          description: string | null
          key: string
          name: string
          rulebook: string | null
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          description?: string | null
          key: string
          name: string
          rulebook?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          description?: string | null
          key?: string
          name?: string
          rulebook?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      goalie_lines: {
        Row: {
          created_at: string
          goals_against: number
          match_id: string
          player_id: string
          shots_faced: number
          team_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          goals_against: number
          match_id: string
          player_id: string
          shots_faced: number
          team_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          goals_against?: number
          match_id?: string
          player_id?: string
          shots_faced?: number
          team_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'goalie_lines_match_id_fkey'
            columns: ['match_id']
            isOneToOne: false
            referencedRelation: 'matches'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'goalie_lines_player_id_fkey'
            columns: ['player_id']
            isOneToOne: false
            referencedRelation: 'players'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'goalie_lines_team_id_fkey'
            columns: ['team_id']
            isOneToOne: false
            referencedRelation: 'teams'
            referencedColumns: ['id']
          },
        ]
      }
      match_goals: {
        Row: {
          assist_id: string | null
          created_at: string
          id: string
          match_id: string
          scorer_id: string | null
          team_id: string
          updated_at: string
        }
        Insert: {
          assist_id?: string | null
          created_at?: string
          id?: string
          match_id: string
          scorer_id?: string | null
          team_id: string
          updated_at?: string
        }
        Update: {
          assist_id?: string | null
          created_at?: string
          id?: string
          match_id?: string
          scorer_id?: string | null
          team_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'match_goals_assist_id_fkey'
            columns: ['assist_id']
            isOneToOne: false
            referencedRelation: 'players'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'match_goals_match_id_fkey'
            columns: ['match_id']
            isOneToOne: false
            referencedRelation: 'matches'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'match_goals_scorer_id_fkey'
            columns: ['scorer_id']
            isOneToOne: false
            referencedRelation: 'players'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'match_goals_team_id_fkey'
            columns: ['team_id']
            isOneToOne: false
            referencedRelation: 'teams'
            referencedColumns: ['id']
          },
        ]
      }
      match_players: {
        Row: {
          created_at: string
          is_franchise: boolean
          is_substitute: boolean
          match_id: string
          player_id: string
          team_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          is_franchise?: boolean
          is_substitute?: boolean
          match_id: string
          player_id: string
          team_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          is_franchise?: boolean
          is_substitute?: boolean
          match_id?: string
          player_id?: string
          team_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'match_players_match_id_fkey'
            columns: ['match_id']
            isOneToOne: false
            referencedRelation: 'matches'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'match_players_player_id_fkey'
            columns: ['player_id']
            isOneToOne: false
            referencedRelation: 'players'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'match_players_team_id_fkey'
            columns: ['team_id']
            isOneToOne: false
            referencedRelation: 'teams'
            referencedColumns: ['id']
          },
        ]
      }
      matches: {
        Row: {
          away_goals: number | null
          away_team_id: string | null
          competition_key: string
          created_at: string
          franchise_substitute: boolean
          home_goals: number | null
          home_team_id: string | null
          id: string
          match_date: string
          notes: string | null
          resolution: string | null
          season_id: string
          stage: string
          start_time: string
          status: string
          updated_at: string
          venue: string | null
        }
        Insert: {
          away_goals?: number | null
          away_team_id?: string | null
          competition_key: string
          created_at?: string
          franchise_substitute?: boolean
          home_goals?: number | null
          home_team_id?: string | null
          id?: string
          match_date: string
          notes?: string | null
          resolution?: string | null
          season_id: string
          stage?: string
          start_time: string
          status?: string
          updated_at?: string
          venue?: string | null
        }
        Update: {
          away_goals?: number | null
          away_team_id?: string | null
          competition_key?: string
          created_at?: string
          franchise_substitute?: boolean
          home_goals?: number | null
          home_team_id?: string | null
          id?: string
          match_date?: string
          notes?: string | null
          resolution?: string | null
          season_id?: string
          stage?: string
          start_time?: string
          status?: string
          updated_at?: string
          venue?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'matches_away_team_fkey'
            columns: ['away_team_id', 'competition_key']
            isOneToOne: false
            referencedRelation: 'teams'
            referencedColumns: ['id', 'competition_key']
          },
          {
            foreignKeyName: 'matches_competition_key_fkey'
            columns: ['competition_key']
            isOneToOne: false
            referencedRelation: 'competitions'
            referencedColumns: ['key']
          },
          {
            foreignKeyName: 'matches_home_team_fkey'
            columns: ['home_team_id', 'competition_key']
            isOneToOne: false
            referencedRelation: 'teams'
            referencedColumns: ['id', 'competition_key']
          },
          {
            foreignKeyName: 'matches_season_id_fkey'
            columns: ['season_id']
            isOneToOne: false
            referencedRelation: 'seasons'
            referencedColumns: ['id']
          },
        ]
      }
      page_views: {
        Row: {
          day: string
          path: string
          updated_at: string
          views: number
        }
        Insert: {
          day?: string
          path: string
          updated_at?: string
          views?: number
        }
        Update: {
          day?: string
          path?: string
          updated_at?: string
          views?: number
        }
        Relationships: []
      }
      photos: {
        Row: {
          caption: string | null
          competition_key: string | null
          created_at: string
          display_order: number
          id: string
          season_id: string
          storage_path: string
          taken_on: string | null
          updated_at: string
        }
        Insert: {
          caption?: string | null
          competition_key?: string | null
          created_at?: string
          display_order?: number
          id?: string
          season_id: string
          storage_path: string
          taken_on?: string | null
          updated_at?: string
        }
        Update: {
          caption?: string | null
          competition_key?: string | null
          created_at?: string
          display_order?: number
          id?: string
          season_id?: string
          storage_path?: string
          taken_on?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'photos_competition_key_fkey'
            columns: ['competition_key']
            isOneToOne: false
            referencedRelation: 'competitions'
            referencedColumns: ['key']
          },
          {
            foreignKeyName: 'photos_season_id_fkey'
            columns: ['season_id']
            isOneToOne: false
            referencedRelation: 'seasons'
            referencedColumns: ['id']
          },
        ]
      }
      membership_statements: {
        Row: {
          balance_cents: number | null
          competition_key: string
          id: string
          payments_cents: number[]
          player_id: string | null
          season_year: number
          source_name: string
          source_row: number
          visible_to: string | null
        }
        Insert: {
          balance_cents?: number | null
          competition_key: string
          id?: string
          payments_cents: number[]
          player_id?: string | null
          season_year: number
          source_name: string
          source_row: number
          visible_to?: string | null
        }
        Update: {
          balance_cents?: number | null
          competition_key?: string
          id?: string
          payments_cents?: number[]
          player_id?: string | null
          season_year?: number
          source_name?: string
          source_row?: number
          visible_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'membership_statements_competition_key_fkey'
            columns: ['competition_key']
            isOneToOne: false
            referencedRelation: 'competitions'
            referencedColumns: ['key']
          },
          {
            foreignKeyName: 'membership_statements_player_id_fkey'
            columns: ['player_id']
            isOneToOne: false
            referencedRelation: 'players'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'membership_statements_season_year_fkey'
            columns: ['season_year']
            isOneToOne: false
            referencedRelation: 'seasons'
            referencedColumns: ['year']
          },
        ]
      }
      player_accounts: {
        Row: {
          created_at: string
          full_name: string
          player_id: string | null
          user_id: string
          username: string
        }
        Insert: {
          created_at?: string
          full_name: string
          player_id?: string | null
          user_id?: string
          username: string
        }
        Update: {
          created_at?: string
          full_name?: string
          player_id?: string | null
          user_id?: string
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: 'player_accounts_player_id_fkey'
            columns: ['player_id']
            isOneToOne: true
            referencedRelation: 'players'
            referencedColumns: ['id']
          },
        ]
      }
      player_link_events: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          id: number
          player_id: string
          request_id: string | null
          user_id: string
        }
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          id?: never
          player_id: string
          request_id?: string | null
          user_id: string
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          id?: never
          player_id?: string
          request_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      player_link_requests: {
        Row: {
          created_at: string
          id: string
          player_id: string
          resolved_at: string | null
          status: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          player_id: string
          resolved_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          player_id?: string
          resolved_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'player_link_requests_player_id_fkey'
            columns: ['player_id']
            isOneToOne: false
            referencedRelation: 'players'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'player_link_requests_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'player_accounts'
            referencedColumns: ['user_id']
          },
        ]
      }
      players: {
        Row: {
          active: boolean
          created_at: string
          first_name: string | null
          full_name: string
          gender: string | null
          id: string
          last_name: string | null
          level: string | null
          position: string | null
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          first_name?: string | null
          full_name: string
          gender?: string | null
          id?: string
          last_name?: string | null
          level?: string | null
          position?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          first_name?: string | null
          full_name?: string
          gender?: string | null
          id?: string
          last_name?: string | null
          level?: string | null
          position?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      published_goalie_stats: {
        Row: {
          competition_key: string
          created_at: string
          games_played: number
          goals_against: number
          id: string
          player_id: string | null
          printed_player_name: string
          printed_team: string | null
          published_on: string
          season_id: string
          shots_faced: number
          source_file: string
          team_id: string | null
          updated_at: string
        }
        Insert: {
          competition_key: string
          created_at?: string
          games_played: number
          goals_against: number
          id?: string
          player_id?: string | null
          printed_player_name: string
          printed_team?: string | null
          published_on: string
          season_id: string
          shots_faced: number
          source_file: string
          team_id?: string | null
          updated_at?: string
        }
        Update: {
          competition_key?: string
          created_at?: string
          games_played?: number
          goals_against?: number
          id?: string
          player_id?: string | null
          printed_player_name?: string
          printed_team?: string | null
          published_on?: string
          season_id?: string
          shots_faced?: number
          source_file?: string
          team_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'published_goalie_stats_competition_key_fkey'
            columns: ['competition_key']
            isOneToOne: false
            referencedRelation: 'competitions'
            referencedColumns: ['key']
          },
          {
            foreignKeyName: 'published_goalie_stats_player_id_fkey'
            columns: ['player_id']
            isOneToOne: false
            referencedRelation: 'players'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'published_goalie_stats_season_id_fkey'
            columns: ['season_id']
            isOneToOne: false
            referencedRelation: 'seasons'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'published_goalie_stats_team_fkey'
            columns: ['team_id', 'competition_key']
            isOneToOne: false
            referencedRelation: 'teams'
            referencedColumns: ['id', 'competition_key']
          },
        ]
      }
      published_player_stats: {
        Row: {
          assists: number
          competition_key: string
          created_at: string
          goals: number
          id: string
          player_id: string | null
          points: number
          printed_player_name: string
          printed_team: string | null
          published_on: string
          season_id: string
          source_file: string
          team_id: string | null
          updated_at: string
        }
        Insert: {
          assists: number
          competition_key: string
          created_at?: string
          goals: number
          id?: string
          player_id?: string | null
          points: number
          printed_player_name: string
          printed_team?: string | null
          published_on: string
          season_id: string
          source_file: string
          team_id?: string | null
          updated_at?: string
        }
        Update: {
          assists?: number
          competition_key?: string
          created_at?: string
          goals?: number
          id?: string
          player_id?: string | null
          points?: number
          printed_player_name?: string
          printed_team?: string | null
          published_on?: string
          season_id?: string
          source_file?: string
          team_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'published_player_stats_competition_key_fkey'
            columns: ['competition_key']
            isOneToOne: false
            referencedRelation: 'competitions'
            referencedColumns: ['key']
          },
          {
            foreignKeyName: 'published_player_stats_player_id_fkey'
            columns: ['player_id']
            isOneToOne: false
            referencedRelation: 'players'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'published_player_stats_season_id_fkey'
            columns: ['season_id']
            isOneToOne: false
            referencedRelation: 'seasons'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'published_player_stats_team_fkey'
            columns: ['team_id', 'competition_key']
            isOneToOne: false
            referencedRelation: 'teams'
            referencedColumns: ['id', 'competition_key']
          },
        ]
      }
      seasons: {
        Row: {
          created_at: string
          ends_on: string | null
          id: string
          starts_on: string | null
          status: string
          updated_at: string
          year: number
        }
        Insert: {
          created_at?: string
          ends_on?: string | null
          id?: string
          starts_on?: string | null
          status?: string
          updated_at?: string
          year: number
        }
        Update: {
          created_at?: string
          ends_on?: string | null
          id?: string
          starts_on?: string | null
          status?: string
          updated_at?: string
          year?: number
        }
        Relationships: []
      }
      sponsors: {
        Row: {
          active: boolean
          created_at: string
          display_order: number
          id: string
          logo_path: string | null
          name: string
          season_id: string
          updated_at: string
          url: string | null
        }
        Insert: {
          active?: boolean
          created_at?: string
          display_order?: number
          id?: string
          logo_path?: string | null
          name: string
          season_id: string
          updated_at?: string
          url?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          display_order?: number
          id?: string
          logo_path?: string | null
          name?: string
          season_id?: string
          updated_at?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'sponsors_season_id_fkey'
            columns: ['season_id']
            isOneToOne: false
            referencedRelation: 'seasons'
            referencedColumns: ['id']
          },
        ]
      }
      team_players: {
        Row: {
          active: boolean
          competition_key: string
          created_at: string
          id: string
          jersey_number: number | null
          player_id: string
          season_id: string
          team_id: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          competition_key: string
          created_at?: string
          id?: string
          jersey_number?: number | null
          player_id: string
          season_id: string
          team_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          competition_key?: string
          created_at?: string
          id?: string
          jersey_number?: number | null
          player_id?: string
          season_id?: string
          team_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'team_players_competition_key_fkey'
            columns: ['competition_key']
            isOneToOne: false
            referencedRelation: 'competitions'
            referencedColumns: ['key']
          },
          {
            foreignKeyName: 'team_players_player_id_fkey'
            columns: ['player_id']
            isOneToOne: false
            referencedRelation: 'players'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'team_players_season_id_fkey'
            columns: ['season_id']
            isOneToOne: false
            referencedRelation: 'seasons'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'team_players_team_fkey'
            columns: ['team_id', 'competition_key']
            isOneToOne: false
            referencedRelation: 'teams'
            referencedColumns: ['id', 'competition_key']
          },
        ]
      }
      teams: {
        Row: {
          active: boolean
          colour: string | null
          competition_key: string
          created_at: string
          full_name: string | null
          id: string
          logo_url: string | null
          nickname: string | null
          short_name: string
          slug: string
          sponsor: string | null
          updated_at: string
        }
        Insert: {
          active?: boolean
          colour?: string | null
          competition_key: string
          created_at?: string
          full_name?: string | null
          id?: string
          logo_url?: string | null
          nickname?: string | null
          short_name: string
          slug: string
          sponsor?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          colour?: string | null
          competition_key?: string
          created_at?: string
          full_name?: string | null
          id?: string
          logo_url?: string | null
          nickname?: string | null
          short_name?: string
          slug?: string
          sponsor?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'teams_competition_key_fkey'
            columns: ['competition_key']
            isOneToOne: false
            referencedRelation: 'competitions'
            referencedColumns: ['key']
          },
        ]
      }
      tournament_calls: {
        Row: {
          competition_key: string | null
          created_at: string
          deposit_cents: number | null
          gender: string | null
          id: string
          name: string
          registration_closes_on: string | null
          season_id: string | null
          starts_on: string | null
          status: string
          substitute_goalkeepers_per_team: number
          team_count: number | null
          total_fee_cents: number | null
          total_players: number | null
          updated_at: string
          venue: string | null
          venue_note: string | null
        }
        Insert: {
          competition_key?: string | null
          created_at?: string
          deposit_cents?: number | null
          gender?: string | null
          id?: string
          name: string
          registration_closes_on?: string | null
          season_id?: string | null
          starts_on?: string | null
          status?: string
          substitute_goalkeepers_per_team?: number
          team_count?: number | null
          total_fee_cents?: number | null
          total_players?: number | null
          updated_at?: string
          venue?: string | null
          venue_note?: string | null
        }
        Update: {
          competition_key?: string | null
          created_at?: string
          deposit_cents?: number | null
          gender?: string | null
          id?: string
          name?: string
          registration_closes_on?: string | null
          season_id?: string | null
          starts_on?: string | null
          status?: string
          substitute_goalkeepers_per_team?: number
          team_count?: number | null
          total_fee_cents?: number | null
          total_players?: number | null
          updated_at?: string
          venue?: string | null
          venue_note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'tournament_calls_competition_key_fkey'
            columns: ['competition_key']
            isOneToOne: false
            referencedRelation: 'competitions'
            referencedColumns: ['key']
          },
          {
            foreignKeyName: 'tournament_calls_season_id_fkey'
            columns: ['season_id']
            isOneToOne: false
            referencedRelation: 'seasons'
            referencedColumns: ['id']
          },
        ]
      }
      tournament_quota_rules: {
        Row: {
          call_id: string | null
          created_at: string
          dimension: string
          id: string
          match_value: string
          max_count: number | null
          min_count: number | null
          sort_order: number
          template_id: string | null
          updated_at: string
        }
        Insert: {
          call_id?: string | null
          created_at?: string
          dimension: string
          id?: string
          match_value: string
          max_count?: number | null
          min_count?: number | null
          sort_order?: number
          template_id?: string | null
          updated_at?: string
        }
        Update: {
          call_id?: string | null
          created_at?: string
          dimension?: string
          id?: string
          match_value?: string
          max_count?: number | null
          min_count?: number | null
          sort_order?: number
          template_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'tournament_quota_rules_call_id_fkey'
            columns: ['call_id']
            isOneToOne: false
            referencedRelation: 'tournament_calls'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'tournament_quota_rules_template_id_fkey'
            columns: ['template_id']
            isOneToOne: false
            referencedRelation: 'tournament_templates'
            referencedColumns: ['id']
          },
        ]
      }
      tournament_templates: {
        Row: {
          competition_key: string | null
          created_at: string
          deposit_cents: number | null
          gender: string | null
          id: string
          name: string
          substitute_goalkeepers_per_team: number
          team_count: number | null
          total_fee_cents: number | null
          total_players: number | null
          updated_at: string
        }
        Insert: {
          competition_key?: string | null
          created_at?: string
          deposit_cents?: number | null
          gender?: string | null
          id?: string
          name: string
          substitute_goalkeepers_per_team?: number
          team_count?: number | null
          total_fee_cents?: number | null
          total_players?: number | null
          updated_at?: string
        }
        Update: {
          competition_key?: string | null
          created_at?: string
          deposit_cents?: number | null
          gender?: string | null
          id?: string
          name?: string
          substitute_goalkeepers_per_team?: number
          team_count?: number | null
          total_fee_cents?: number | null
          total_players?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'tournament_templates_competition_key_fkey'
            columns: ['competition_key']
            isOneToOne: false
            referencedRelation: 'competitions'
            referencedColumns: ['key']
          },
        ]
      }
      site_content: {
        Row: {
          body: string
          key: string
          language: string
          title: string | null
          updated_at: string
        }
        Insert: {
          body: string
          key: string
          language: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          body?: string
          key?: string
          language?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      visit_facts: {
        Row: {
          day: string
          fact: string
          updated_at: string
          value: string
          visits: number
        }
        Insert: {
          day?: string
          fact: string
          updated_at?: string
          value: string
          visits?: number
        }
        Update: {
          day?: string
          fact?: string
          updated_at?: string
          value?: string
          visits?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      assign_membership_statement: {
        Args: {
          p_player_id?: string
          p_statement_id: string
        }
        Returns: undefined
      }
      export_member_directory: {
        Args: never
        Returns: {
          active_tournaments: string
          balance_cents: number
          birth_date: string
          competition: string
          declared_member: boolean
          declared_tournament: string
          document: string
          due_on: string
          email: string
          entry_key: string
          fee_cents: number
          full_name: string
          membership_active: boolean
          payment_dates: string[]
          payment_methods: string[]
          payments_cents: number[]
          phone: string
          player_id: string
          registration_role: string
          season_year: number
          sport_level: string
          sport_position: string
          statement_id: string
          substitute_if_full: boolean
          username: string
          wants_referee: boolean
          wants_table: boolean
        }[]
      }
      has_player_registration: { Args: { p_user_id: string }; Returns: boolean }
      launch_tournament_call: {
        Args: { p_template_id: string }
        Returns: string
      }
      list_player_segments: {
        Args: never
        Returns: {
          record_key: string
          player_id: string
          full_name: string
          sport_level: string
          category: number
        }[]
      }
      membership_editor: {
        Args: { p_player_id?: string; p_statement_id?: string }
        Returns: {
          due_on: string
          fee_cents: number
          membership_active: boolean
          payment_dates: string[]
          payment_methods: string[]
        }[]
      }
      my_admin_role: { Args: never; Returns: string }
      record_view: { Args: { page: string }; Returns: undefined }
      record_visit: {
        Args: {
          device?: string
          entry?: string
          referrer?: string
          visitor?: string
        }
        Returns: undefined
      }
      request_player_link: { Args: { p_player_id: string }; Returns: string }
      review_player_link: {
        Args: {
          p_action: string
          p_player_id: string
          p_request_id?: string
          p_user_id: string
        }
        Returns: undefined
      }
      save_league_membership: {
        Args: { p_active: boolean; p_fee_cents?: number; p_player_id: string }
        Returns: undefined
      }
      save_membership_payment_details: {
        Args: {
          p_due_on?: string
          p_payment_dates: (string | null)[]
          p_payment_methods: string[]
          p_statement_id: string
        }
        Returns: undefined
      }
      save_player_category: {
        Args: { p_player_id: string; p_category?: number }
        Returns: undefined
      }
      save_player_registration: {
        Args: {
          p_birth_date: string
          p_declared_member: boolean
          p_declared_tournament: string
          p_document: string
          p_full_name: string
          p_phone: string
          p_position: string
          p_registration_role: string
          p_sport_level: string
          p_substitute_if_full: boolean
          p_user_id: string
          p_username: string
          p_wants_referee: boolean
          p_wants_table: boolean
        }
        Returns: undefined
      }
      set_my_avatar: {
        Args: { p_avatar_id?: string; p_photo?: boolean }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] &
        DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] &
        DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema['CompositeTypes']
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
