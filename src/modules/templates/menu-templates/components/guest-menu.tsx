import { Clock, MapPin, Phone, Plus, SlidersHorizontal, Star, Wifi } from 'lucide-react'
import type { ReactNode } from 'react'

import type { TemplatesContent } from '@/i18n/messages'
import type { GuestMenuCategory } from '@/modules/catalog'
import type { Weekday } from '@/modules/tenancy/rules'
import { Logo } from '@/shared/components/brand/logo'
import { formatMoney, interpolate, usdToKhr } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'
import { pickText } from '@/shared/i18n/translated-text'
import { cn } from '@/shared/lib/utils'

import type { RestaurantProfile } from '../../server/profile'
import { templateFontVariables } from '../fonts'
import { isDarkTemplate, type MenuTemplate } from '../registry'
import { templateStyle } from '../theme'
import { CopyButton } from './copy-button'
import { FallbackImage } from './fallback-image'
import { DishPlaceholder, HeroBackdrop, Monogram } from './placeholders'
import { SocialLinks } from './social-links'

type Dish = GuestMenuCategory['dishes'][number]

/**
 * The menu as guests see it, in a template (guide S01–S02, browse only for now): restaurant hero,
 * sticky category chips, dishes in the template's layout, sold out greyed, "Powered by tok-scan".
 * The SAME component serves the guest QR page and the owner's preview, so the preview is exact.
 * Colours and fonts come only from the template's CSS variables.
 */
export function GuestMenu({
     template,
     profile,
     today,
     table,
     categories,
     locale,
     copy,
     khrRate,
     menu = null,
     renderAdd,
}: {
     template: MenuTemplate
     /** Logo, cover, description, Wi-Fi, contact, hours, social links */
     profile: RestaurantProfile
     /** Today's weekday in the restaurant's time zone (for "Open today") */
     today: Weekday | null
     /** "Table 07" — shown when opened from a table QR */
     table?: string
     categories: GuestMenuCategory[]
     locale: Locale
     copy: TemplatesContent['guest']
     /** KHR per USD when the restaurant shows Riel prices too (Settings → Guest menu); else null */
     khrRate: number | null
     /** The menu on now (Lunch · 11:00–14:30) and, off-hours, the next one ("Dinner from 17:00") */
     menu?: { name: string; hours: string | null; next: string | null } | null
     /** The guest page's "add to cart" button for a dish; without it (preview) a plain + is drawn */
     renderAdd?: (dish: Dish) => ReactNode
}) {
     const description = pickText(profile.description, locale)
     const openToday = today !== null && profile.hours.days.includes(today)
     const wifi = profile.wifi.showOnMenu && profile.wifi.name ? profile.wifi : null
     return (
          <div
               style={templateStyle(template)}
               className={cn('min-h-dvh bg-(--tpl-bg) text-(--tpl-text)', templateFontVariables)}
          >
               <div className="mx-auto flex min-h-dvh max-w-md flex-col">
                    <header className="relative overflow-hidden bg-(--tpl-hero) text-(--tpl-on-hero)">
                         {profile.coverUrl ? (
                              <>
                                   <FallbackImage
                                        src={profile.coverUrl}
                                        className="absolute inset-0 size-full object-cover"
                                        fallback={<HeroBackdrop />}
                                   />
                                   {/* Darken the photo so the name stays readable on any cover */}
                                   <span
                                        aria-hidden
                                        className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/35 to-black/10"
                                   />
                              </>
                         ) : (
                              <HeroBackdrop />
                         )}
                         <div
                              className={cn(
                                   'relative px-5 pt-10 pb-7',
                                   profile.coverUrl && 'pt-28 text-white',
                              )}
                         >
                              <FallbackImage
                                   src={profile.logoUrl}
                                   className="mb-4 size-14 rounded-2xl object-cover shadow-md"
                                   fallback={
                                        <Monogram
                                             name={profile.name}
                                             className="mb-4 size-14 rounded-2xl text-xl shadow-md"
                                        />
                                   }
                              />
                              <h1 className="text-3xl leading-tight font-semibold [font-family:var(--tpl-heading)]">
                                   {profile.name}
                              </h1>
                              {description && (
                                   <p className="mt-1.5 text-sm opacity-90">{description}</p>
                              )}
                              {(table || menu) && (
                                   <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold opacity-90">
                                        {table && <span>{table}</span>}
                                        {menu && (
                                             <span className="rounded-full bg-black/15 px-2.5 py-0.5 text-xs">
                                                  {menu.hours
                                                       ? `${menu.name} · ${menu.hours}`
                                                       : menu.name}
                                             </span>
                                        )}
                                   </p>
                              )}
                         </div>
                    </header>

                    {(wifi ||
                         menu?.next ||
                         profile.phone ||
                         profile.address ||
                         profile.hours.days.length > 0) && (
                         <section className="mx-5 mt-4 space-y-3 rounded-(--tpl-radius) border border-(--tpl-border) bg-(--tpl-surface) p-4 text-sm">
                              {profile.hours.days.length > 0 && (
                                   <p className="flex items-center gap-2">
                                        <Clock
                                             aria-hidden
                                             className="size-4 shrink-0 text-(--tpl-muted)"
                                        />
                                        {openToday
                                             ? interpolate(copy.openToday, {
                                                    opens: profile.hours.opens,
                                                    closes: profile.hours.closes,
                                               })
                                             : copy.closedToday}
                                   </p>
                              )}
                              {menu?.next && (
                                   <p className="flex items-center gap-2 font-semibold text-(--tpl-accent)">
                                        <Clock aria-hidden className="size-4 shrink-0" />
                                        {menu.next}
                                   </p>
                              )}
                              {wifi && (
                                   <div className="flex items-center gap-2">
                                        <Wifi
                                             aria-hidden
                                             className="size-4 shrink-0 text-(--tpl-muted)"
                                        />
                                        <p className="min-w-0 flex-1">
                                             <span className="font-semibold">{wifi.name}</span>
                                             {wifi.password && (
                                                  <span className="block text-xs text-(--tpl-muted)">
                                                       {copy.password}:{' '}
                                                       <span className="font-mono tracking-wide">
                                                            {wifi.password}
                                                       </span>
                                                  </span>
                                             )}
                                        </p>
                                        {wifi.password && (
                                             <CopyButton
                                                  text={wifi.password}
                                                  labels={{ copy: copy.copy, copied: copy.copied }}
                                             />
                                        )}
                                   </div>
                              )}
                              {(profile.phone || profile.address) && (
                                   <div className="flex flex-wrap gap-2 pt-1">
                                        {profile.phone && (
                                             <a
                                                  href={`tel:${profile.phone}`}
                                                  className="inline-flex items-center gap-1.5 rounded-full border border-(--tpl-border) px-3 py-1.5 text-xs font-semibold"
                                             >
                                                  <Phone aria-hidden className="size-3.5" />
                                                  {copy.call}
                                             </a>
                                        )}
                                        {profile.address && (
                                             <a
                                                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(profile.address)}`}
                                                  target="_blank"
                                                  rel="noopener noreferrer"
                                                  className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-(--tpl-border) px-3 py-1.5 text-xs font-semibold"
                                             >
                                                  <MapPin
                                                       aria-hidden
                                                       className="size-3.5 shrink-0"
                                                  />
                                                  <span className="truncate">
                                                       {copy.directions}
                                                  </span>
                                             </a>
                                        )}
                                   </div>
                              )}
                         </section>
                    )}

                    {categories.length === 0 ? (
                         <p className="flex-1 px-5 py-16 text-center text-(--tpl-muted)">
                              {copy.empty}
                         </p>
                    ) : (
                         <>
                              <nav
                                   aria-label={copy.categories}
                                   className="sticky top-0 z-10 flex gap-2 overflow-x-auto border-b border-(--tpl-border) bg-(--tpl-bg)/95 px-5 py-3 backdrop-blur"
                              >
                                   {categories.map((c, i) => (
                                        <a
                                             key={c.id}
                                             href={`#cat-${c.id}`}
                                             className={cn(
                                                  'shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold whitespace-nowrap',
                                                  i === 0
                                                       ? 'bg-(--tpl-accent) text-(--tpl-on-accent)'
                                                       : 'border border-(--tpl-border) text-(--tpl-muted) hover:text-(--tpl-text)',
                                             )}
                                        >
                                             {pickText(c.name, locale)}
                                        </a>
                                   ))}
                              </nav>

                              <main className="flex-1 space-y-8 px-5 py-6">
                                   {categories.map((c) => (
                                        <section
                                             key={c.id}
                                             id={`cat-${c.id}`}
                                             className="scroll-mt-16"
                                        >
                                             <h2 className="mb-3 text-xl font-semibold [font-family:var(--tpl-heading)]">
                                                  {pickText(c.name, locale)}
                                             </h2>
                                             <div
                                                  className={cn(
                                                       template.layout === 'cards'
                                                            ? 'grid grid-cols-2 gap-3'
                                                            : template.layout === 'editorial'
                                                              ? 'space-y-5'
                                                              : 'space-y-3',
                                                  )}
                                             >
                                                  {c.dishes.map((d) => (
                                                       <DishCard
                                                            key={d.id}
                                                            dish={d}
                                                            layout={template.layout}
                                                            locale={locale}
                                                            copy={copy}
                                                            khrRate={khrRate}
                                                            add={renderAdd?.(d)}
                                                       />
                                                  ))}
                                             </div>
                                        </section>
                                   ))}
                              </main>
                         </>
                    )}

                    <footer className="space-y-4 border-t border-(--tpl-border) px-5 py-6 text-center">
                         <SocialLinks links={profile.social} />
                         <p className="flex items-center justify-center gap-2 text-xs text-(--tpl-muted)">
                              {copy.powered} <Logo size="sm" inverted={isDarkTemplate(template)} />
                         </p>
                    </footer>
               </div>
          </div>
     )
}

function DishCard({
     dish,
     layout,
     locale,
     copy,
     khrRate,
     add,
}: {
     dish: Dish
     layout: MenuTemplate['layout']
     locale: Locale
     copy: TemplatesContent['guest']
     khrRate: number | null
     /** The guest page's add button (else a plain +) */
     add?: ReactNode
}) {
     const name = pickText(dish.name, locale)
     const description = pickText(dish.description, locale)
     const row = layout === 'list'
     const photo = (
          <div
               className={cn(
                    'relative flex shrink-0 items-center justify-center overflow-hidden',
                    row
                         ? 'size-24 rounded-(--tpl-radius)'
                         : layout === 'editorial'
                           ? 'aspect-4/3'
                           : 'aspect-square',
               )}
          >
               <FallbackImage
                    src={dish.photo?.url}
                    className="size-full object-cover"
                    fallback={<DishPlaceholder size={row ? 'sm' : 'md'} />}
               />
               {dish.badge !== 'none' && (
                    <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-(--tpl-accent) px-2 py-0.5 text-[0.6875rem] font-semibold text-(--tpl-on-accent)">
                         <Star aria-hidden className="size-3" />
                         {copy.badges[dish.badge]}
                    </span>
               )}
          </div>
     )
     const body = (
          <div className={cn('min-w-0 flex-1', !row && 'p-3')}>
               <h3
                    className={cn(
                         'font-semibold [font-family:var(--tpl-heading)]',
                         layout === 'editorial' ? 'text-lg' : 'text-base',
                    )}
               >
                    {name}
               </h3>
               {description && (
                    <p className="mt-0.5 line-clamp-2 text-sm text-(--tpl-muted)">{description}</p>
               )}
               {/* Options (size, spice…): the guest knows before tapping + — every template */}
               {dish.optionGroups.length > 0 && (
                    <p className="mt-1 flex items-center gap-1 text-xs font-medium text-(--tpl-muted)">
                         <SlidersHorizontal aria-hidden className="size-3.5 shrink-0" />
                         <span className="line-clamp-1">
                              {interpolate(copy.options, {
                                   names: dish.optionGroups
                                        .map((g) => pickText(g.name, locale))
                                        .join(' · '),
                              })}
                         </span>
                    </p>
               )}
               <div className="mt-2 flex flex-wrap items-end justify-between gap-2">
                    <span className="flex flex-col">
                         <span className="tabular font-semibold">{formatMoney(dish.price)}</span>
                         {khrRate !== null && (
                              <span className="tabular text-xs whitespace-nowrap text-(--tpl-muted)">
                                   ≈ {formatMoney(usdToKhr(dish.price, khrRate), 'KHR')}
                              </span>
                         )}
                    </span>
                    {dish.available ? (
                         <span className="flex items-center gap-2">
                              {dish.prepMinutes && (
                                   <span className="flex items-center gap-1 text-xs text-(--tpl-muted)">
                                        <Clock aria-hidden className="size-3.5" />
                                        {interpolate(copy.minutes, { count: dish.prepMinutes })}
                                   </span>
                              )}
                              {add ?? (
                                   <span
                                        aria-hidden
                                        className="flex size-8 items-center justify-center rounded-full bg-(--tpl-accent) text-(--tpl-on-accent)"
                                   >
                                        <Plus className="size-4" />
                                   </span>
                              )}
                         </span>
                    ) : (
                         <span className="rounded-full border border-(--tpl-border) px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-(--tpl-muted)">
                              {copy.soldOut}
                         </span>
                    )}
               </div>
          </div>
     )
     return (
          <article
               className={cn(
                    'overflow-hidden rounded-(--tpl-radius) border border-(--tpl-border) bg-(--tpl-surface) shadow-(--tpl-card-shadow)',
                    row && 'flex items-center gap-3 p-3',
                    !dish.available && 'opacity-55',
               )}
          >
               {photo}
               {body}
          </article>
     )
}
