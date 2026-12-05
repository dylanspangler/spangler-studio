# Studio (admin) style spec

Drawn from three reference dashboards: one light with purple and pink accents, one dark with mint accents, and one light with green accents. They share a structure: white rounded cards on a soft grey page, a filled pill for the active nav item, KPI tiles with a tinted icon square, card headers with the title on the left and a small "View all" button on the right, rounded bars and soft area fills, and thin outline icons.

The accent colours are not copied. They are each product's own brand, so Spangler blue `#0c5270` stays the primary colour. Light mode follows two of the three references.

Scope: the admin CRM (`.studio-shell`) only. Client pages, the agreement, pay and delivery pages, and the public sites keep their current look. Previews of client pages inside the admin (`.client-preview`) keep the client look too.

The tokens live in one place: the `Studio design tokens` block in `src/app/globals.css`.

## Colour
| Role | Hex | Notes |
|---|---|---|
| Page background | `#f3f6f9` | Soft cool grey behind the cards |
| Card / surface | `#ffffff` | |
| Raised inner surface | `#f7f9fb` | Inbox rows, inputs at rest |
| Primary accent | `#0c5270` | Spangler blue. Active nav pill, primary buttons, numbers. 8.6:1 on white |
| Primary hover | `#0a4560` | |
| Primary soft | `#e5eff4` | Icon tiles, hover rows, selected chips. Primary text on it is 7.3:1 |
| Secondary accent | `#3d9fc2` | Chart highlights and gradients only, never text (3.0:1) |
| Secondary soft | `#e3f3f8` | |
| Text | `#0f2433` | 15.9:1 on white |
| Muted text | `#5a6b78` | 5.5:1 on white, 5.1:1 on the page background |
| Border | `#e3e9ee` | Card hairline |
| Border, strong | `#cbd6de` | Inputs |
| Success | `#166534` on `#dcfce7` | Pills such as "Paid" or "+8%" |
| Warning | `#92400e` on `#fef3c7` | |
| Error | `#b42318` on `#fee4e2` | |

## Type
- Family: Plus Jakarta Sans (Google Font), close to the geometric sans in the references.
- Page title: 30px / 700 / -0.02em.
- Card title: 15px / 600.
- Big numbers: 28–30px / 700, primary colour, tabular figures.
- Body: 14px / 400–500.
- Labels and table headers: 12px / 600, uppercase, 0.04em tracking, muted.

## Layout
- Sidebar: 248px, white, right hairline, sticky full height. Small uppercase group labels. Items are 40px tall with an 18px icon. The active item is a filled primary pill (12px radius) with white text; hover is primary-soft.
- Top bar (desktop): sticky, translucent white with blur, 64px. It holds the contact search, which uses the existing Contacts search.
- Content: max width 1280px, padding 24px (16px on phones), 20px gap between cards.
- Dashboard grid: 3 KPI tiles per row on desktop, 2 on tablet, 1 on phones. Two-column card rows become one column below 1024px.
- Mobile (under 768px): the sidebar collapses into a menu button that opens a slide-in panel with every link. The top bar shows the page name.

## Cards
- Radius 18px, white, 1px `#e3e9ee` hairline, shadow `0 1px 2px rgb(16 36 51/.04), 0 6px 20px rgb(16 36 51/.05)`.
- Padding 20px.
- Header: title on the left, a small rounded "View all" style button on the right.
- Hover (on clickable cards): lift 2px with a deeper shadow. Reduced motion turns this off.

## Components
- Buttons: 10px radius. Primary is filled blue; secondary is white with a strong border. Focus ring is 3px primary, offset 2px.
- Pills / badges: fully rounded, 12px / 600, tinted background with dark text (success, warning, error, primary).
- Tables: 12px uppercase muted headers, rows about 52px, hairline dividers, hover in primary-soft. Name cells get a round initials avatar.
- Progress bars: 8px, fully rounded, primary on a primary-soft track.
- Inputs: 10px radius, strong border, focus border and ring in primary.
- Segmented tabs (pipeline switch): pill group; the active pill is filled primary.

## Charts
- Bars: rounded tops (8px), soft grey-blue bars, with the latest month in solid primary. This follows the reference that highlights one bar.
- Dashed gridlines in the border colour; value labels in muted 11px text.
- There is no line or area chart, legend or tooltip in the app, so none are added.

## Icons
lucide-react outline icons, 1.75 stroke: 18px in the nav and 20px in KPI tiles, on a 40px primary-soft rounded square.

## Not carried over, because the app has no matching feature
Notifications bell, profile avatar, a world map, upgrade or promo cards, a "send money" panel, and percentage change against the last period (the app does not track it).
