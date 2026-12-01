import { mediaUrl } from '../admin/mediaFiles'
import {
  isTournamentCallStatus,
  isTournamentGender,
  isTournamentVenue,
  type TournamentCall,
} from '../utils/tournament-phase'
import {
  PUBLIC_CONTACT_SELECT,
  PUBLIC_PHOTOS_SELECT,
  PUBLIC_SPONSORS_SELECT,
  PUBLIC_TOURNAMENT_CALLS_SELECT,
} from './queries'
import { getSupabaseClient } from './supabase-client'

/**
 * What the panel publishes for the public site: sponsors and photographs.
 *
 * This module exists because of a real loss: the panel wrote sponsors to the
 * database and the public page rendered an empty list forever, because nothing
 * ever read them back. An administrator's afternoon of work, invisible. Every
 * failure here answers an empty list for the same reason the season falls back
 * to the seed: a paused database must cost a section its content, never the page.
 */
export interface PublicSponsor {
  name: string
  href?: string
  logoUrl?: string
}

export interface PublicPhoto {
  url: string
  caption: string | null
}

export async function loadPublicSponsors(): Promise<PublicSponsor[]> {
  try {
    const client = await getSupabaseClient()
    if (!client) return []
    const { data, error } = await client
      .from('sponsors')
      .select(PUBLIC_SPONSORS_SELECT)
      .eq('active', true)
      .order('display_order')
    if (error || !data) return []
    return data.map((row) => ({
      name: row.name,
      ...(row.url ? { href: row.url } : {}),
      ...(row.logo_path
        ? { logoUrl: mediaUrl(row.logo_path) ?? undefined }
        : {}),
    }))
  } catch {
    return []
  }
}

export async function loadPublicPhotos(): Promise<PublicPhoto[]> {
  try {
    const client = await getSupabaseClient()
    if (!client) return []
    const { data, error } = await client
      .from('photos')
      .select(PUBLIC_PHOTOS_SELECT)
      .order('display_order')
    if (error || !data) return []
    return data.flatMap((row) => {
      const url = mediaUrl(row.storage_path)
      return url === null ? [] : [{ url, caption: row.caption }]
    })
  } catch {
    return []
  }
}

/**
 * The calls the home can announce: open, closed or started. A draft is hidden
 * by row level security from a visitor, and asked for by status here anyway,
 * because a general administrator browsing the public site is allowed to read
 * drafts and must not see one announced. Cancelled and finished calls are never
 * announced, so they are not fetched.
 */
const ANNOUNCED_CALL_STATUSES = ['open', 'closed', 'started'] as const

/**
 * The live tournament calls, for `tournamentPhase()` to turn into the upcoming
 * list and the fold. Every failure answers an empty list, and an empty list is
 * exactly today's home: no announcement, nothing folded.
 */
export async function loadUpcomingTournaments(): Promise<TournamentCall[]> {
  try {
    const client = await getSupabaseClient()
    if (!client) return []
    const { data, error } = await client
      .from('tournament_calls')
      .select(PUBLIC_TOURNAMENT_CALLS_SELECT)
      .in('status', ANNOUNCED_CALL_STATUSES)
    if (error || !data) return []
    return data.flatMap((row) =>
      isTournamentCallStatus(row.status)
        ? [
            {
              id: row.id,
              name: row.name,
              competitionKey:
                row.competition_key === 'beer' || row.competition_key === 'wubl'
                  ? row.competition_key
                  : null,
              startsOn: row.starts_on,
              venue: isTournamentVenue(row.venue) ? row.venue : null,
              venueNote: row.venue_note,
              status: row.status,
              registrationClosesOn: row.registration_closes_on,
              gender: isTournamentGender(row.gender) ? row.gender : null,
              totalPlayers: row.total_players,
              depositCents: row.deposit_cents,
            },
          ]
        : [],
    )
  } catch {
    return []
  }
}

export interface PublicContactChannel {
  label: string
  href: string
  glyph?: string
  /** Which drawn icon the channel gets; null keeps the operator's emoji. */
  kind: ChannelKind
  /** The visible address under the name: the @handle or the mail address. */
  detail: string | null
}

/**
 * Whether a stored href may become a link. The database constraint already
 * refuses anything that is not web or mailto, but the browser is the layer that
 * executes an href, so it checks again: two layers, one rule.
 */
function isContactHref(href: string): boolean {
  return /^(https?:\/\/|mailto:)/i.test(href.trim())
}

/** The places a league actually links, by host, in the words people use. */
const CHANNEL_NAMES: readonly (readonly [string, string])[] = [
  ['instagram.com', 'Instagram'],
  ['facebook.com', 'Facebook'],
  ['wa.me', 'WhatsApp'],
  ['whatsapp.com', 'WhatsApp'],
  ['youtube.com', 'YouTube'],
  ['tiktok.com', 'TikTok'],
  ['x.com', 'X'],
  ['twitter.com', 'X'],
]

/**
 * A readable name for a channel whose label is just its address.
 *
 * The panel asks for a name and an address separately, and the first thing an
 * operator did was paste the address into both — so the contact page printed
 * HTTPS://WWW.INSTAGRAM.COM/... in display capitals. Their data is left exactly
 * as they wrote it; what changes is that the site refuses to *print* a URL as a
 * name: a known host gets its everyday name, a mailto gets its address, and
 * anything else gets its hostname.
 */
export function friendlyChannelLabel(label: string, href: string): string {
  const looksLikeAddress = /^(https?:\/\/|mailto:|www\.)/i.test(label.trim())
  if (!looksLikeAddress) return label

  if (/^mailto:/i.test(href)) return href.replace(/^mailto:/i, '')
  try {
    const host = new URL(href).hostname.toLowerCase().replace(/^www\./, '')
    const known = CHANNEL_NAMES.find(
      ([name]) => host === name || host.endsWith(`.${name}`),
    )
    return known ? known[1] : host
  } catch {
    return label
  }
}

export async function loadContactChannels(): Promise<PublicContactChannel[]> {
  try {
    const client = await getSupabaseClient()
    if (!client) return []
    const { data, error } = await client
      .from('contact_channels')
      .select(PUBLIC_CONTACT_SELECT)
      .eq('active', true)
      .order('display_order')
    if (error || !data) return []
    return data.flatMap((row) =>
      isContactHref(row.href)
        ? [
            {
              label: friendlyChannelLabel(row.label, row.href),
              href: row.href,
              ...(row.glyph ? { glyph: row.glyph } : {}),
              kind: channelKind(row.href),
              detail: channelDetail(row.href),
            },
          ]
        : [],
    )
  } catch {
    return []
  }
}

/** The channels the site draws a real icon for, recognised by their address. */
export type ChannelKind = 'instagram' | 'mail' | 'whatsapp' | 'facebook' | null

/**
 * Which icon a channel gets, from its address and never from the stored emoji:
 * the first Instagram row shipped wearing two beer mugs, because the panel's
 * glyph field renders whatever an operator types. A known destination has one
 * right icon; the emoji stays only for channels the site does not recognise.
 */
export function channelKind(href: string): ChannelKind {
  if (/^mailto:/i.test(href)) return 'mail'
  try {
    const host = new URL(href).hostname.toLowerCase().replace(/^www\./, '')
    if (host.endsWith('instagram.com')) return 'instagram'
    if (host.endsWith('facebook.com') || host === 'fb.com' || host === 'fb.me')
      return 'facebook'
    if (host.endsWith('whatsapp.com') || host === 'wa.me') return 'whatsapp'
  } catch {
    return null
  }
  return null
}

/**
 * The address a visitor can read under the channel's name, because "Instagram"
 * alone does not say *which* account and a card that hides its destination
 * makes people hover before they trust it. A profile URL yields its @handle, a
 * mailto its address, any other site its hostname. WhatsApp yields nothing:
 * its links carry a phone number, and this site does not print phone numbers.
 */
export function channelDetail(href: string): string | null {
  if (/^mailto:/i.test(href)) return href.replace(/^mailto:/i, '').trim()
  const kind = channelKind(href)
  if (kind === 'whatsapp') return null
  try {
    const url = new URL(href)
    const handle = url.pathname.split('/').filter(Boolean)[0]
    if ((kind === 'instagram' || kind === 'facebook') && handle)
      return `@${decodeURIComponent(handle)}`
    return url.hostname.toLowerCase().replace(/^www\./, '')
  } catch {
    return null
  }
}
