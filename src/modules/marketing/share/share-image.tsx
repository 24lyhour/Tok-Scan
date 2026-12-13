import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { ImageResponse } from 'next/og'

import { getNamespace } from '@/i18n/messages'
import { COLORS } from '@/shared/config/colors'
import { getServerURL } from '@/shared/config/server-url'

/** Facebook / LinkedIn / Telegram / X large card size */
export const SHARE_IMAGE_SIZE = { width: 1200, height: 630 }

// Link previews are fetched by crawlers without a language cookie → English
const landing = getNamespace('en', 'landing')
const copy = landing.hero
/** QR menu · POS · Live stock · ABA PAY → one chip each */
const features = landing.meta.imageTagline.split(' · ')

/** The picture's description for screen readers (og:image:alt) */
export const SHARE_IMAGE_ALT = `${copy.titleLine1} ${copy.titleLine2} ${landing.meta.imageTagline}. ${copy.eyebrow}`

/**
 * The picture shown when someone shares a tok-scan link (Facebook, Telegram, LinkedIn, X,
 * WhatsApp…): brand green, logo, the landing headline, the main features as chips and the
 * free-trial call to action.
 */
export async function renderShareImage() {
     const logo = await readFile(path.join(process.cwd(), 'public', 'favicon.svg'))
     const logoSrc = `data:image/svg+xml;base64,${logo.toString('base64')}`
     const host = getServerURL().replace(/^https?:\/\//, '') || 'tok-scan.store'
     // Paper at lower opacity (ImageResponse has no color-mix)
     const muted = 'rgba(250, 248, 244, 0.72)'
     const chipLine = 'rgba(250, 248, 244, 0.28)'
     const chipFill = 'rgba(250, 248, 244, 0.08)'

     return new ImageResponse(
          <div
               style={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    padding: '64px 72px',
                    background: COLORS['brand-900'],
                    color: COLORS.paper,
                    position: 'relative',
               }}
          >
               {/* Soft saffron glow, top right */}
               <div
                    style={{
                         position: 'absolute',
                         top: -220,
                         right: -160,
                         width: 620,
                         height: 620,
                         borderRadius: 620,
                         background: COLORS['saffron-500'],
                         opacity: 0.14,
                    }}
               />
               <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain <img> */}
                    <img src={logoSrc} width={84} height={84} alt="" />
                    <div style={{ fontSize: 46, fontWeight: 700, letterSpacing: -1 }}>tok·scan</div>
               </div>

               <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <div style={{ fontSize: 30, color: COLORS['saffron-500'], fontWeight: 600 }}>
                         {copy.eyebrow}
                    </div>
                    <div
                         style={{
                              fontSize: 84,
                              fontWeight: 800,
                              letterSpacing: -3,
                              lineHeight: 1.05,
                              marginTop: 18,
                         }}
                    >
                         {copy.titleLine1}
                    </div>
                    <div
                         style={{
                              fontSize: 84,
                              fontWeight: 800,
                              letterSpacing: -3,
                              lineHeight: 1.05,
                              color: COLORS['saffron-500'],
                         }}
                    >
                         {copy.titleLine2}
                    </div>
                    <div style={{ display: 'flex', gap: 14, marginTop: 26 }}>
                         {features.map((feature) => (
                              <div
                                   key={feature}
                                   style={{
                                        display: 'flex',
                                        padding: '10px 22px',
                                        borderRadius: 999,
                                        border: `2px solid ${chipLine}`,
                                        background: chipFill,
                                        fontSize: 26,
                                        fontWeight: 600,
                                   }}
                              >
                                   {feature}
                              </div>
                         ))}
                    </div>
               </div>

               <div
                    style={{
                         display: 'flex',
                         alignItems: 'center',
                         justifyContent: 'space-between',
                    }}
               >
                    <div
                         style={{
                              display: 'flex',
                              padding: '14px 28px',
                              borderRadius: 999,
                              background: COLORS['saffron-500'],
                              color: COLORS['brand-900'],
                              fontSize: 28,
                              fontWeight: 700,
                         }}
                    >
                         {copy.primaryCta}
                    </div>
                    <div style={{ fontSize: 28, color: muted }}>{host}</div>
               </div>
          </div>,
          { ...SHARE_IMAGE_SIZE },
     )
}
