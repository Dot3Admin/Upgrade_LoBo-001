# MyDelu Responsive Design Spec (V657)

## 3-Level Viewport State System

| Level | Condition | UX Mode |
|-------|-----------|---------|
| **Large** | width ≥ 430 && height ≥ 800 | Full experience (iPhone 15 Pro Max baseline) |
| **Medium** | width 360-429 && height 650-799 | Slightly reduced, single-open accordion |
| **Small** | width ≤ 359 OR height ≤ 649 OR **keyboard open** | Compact mode with UX changes |

## Small State UX Rules

### 1. Single Active Card (Accordion Lock)
- Only ONE card can be expanded at a time
- Expanding a card auto-collapses others to header-only
- When keyboard opens: only the focused card is visible

### 2. CTA Fixed at Bottom
- CTA is NOT part of content flow
- Position: `fixed` at bottom with `safe-area-inset-bottom`
- Content area has padding-bottom equal to CTA height + safe area
- When keyboard opens: CTA collapses to compact single-row (icon-only for storage button)

### 3. Bottom Sheet for Dropdowns
- On Small state, long dropdowns open as bottom-sheet modal
- Prevents overlap issues and improves touch accessibility
- Max height: 60vh with internal scroll

### 4. Typography & Spacing Scale
All values use CSS variables with `clamp()` for fluid scaling:

```css
/* Small state overrides */
--text-xs: 10px;
--text-sm: 11px;
--text-base: 13px;
--text-lg: 14px;
--control-h-sm: 32px;
--control-h-md: 36px;
--chip-h: 26px;
--card-px: 10px;
```

## Card Layer Hierarchy

Visual hierarchy using brightness and shadow (NO BORDERS):

| State | Brightness | Shadow |
|-------|------------|--------|
| Base | 0.95 | `0 4px 12px rgba(0,0,0,0.25)` |
| Active | 1.05 | `0 8px 24px rgba(0,0,0,0.4)` |
| Collapsed | 0.85 | `0 2px 8px rgba(0,0,0,0.2)` |

## Keyboard Handling

### Detection
- Uses `visualViewport` API
- Keyboard detected when: `window.innerHeight - visualViewport.height > 150px`

### Behavior
1. CTA collapses to compact mode
2. Only focused card remains visible (Single Task Focus)
3. Focused input scrolls into view
4. Safe area adjustments applied

## CSS Classes

```css
.card-layer-base     /* Default card state */
.card-layer-active   /* Expanded/focused card */
.card-layer-collapsed /* Minimized card */
.touch-target        /* Min 44px touch area */
.text-responsive-*   /* Responsive typography */
.p-responsive        /* Responsive padding */
```

## Test Matrix

| Device | Resolution | State |
|--------|------------|-------|
| iPhone X | 375×812 | Small/Medium |
| iPhone 15 Pro Max | 430×932 | Large (baseline) |
| Android Small | 360×800 | Medium |
| Android Large | 412×915 | Large |
| Any + Keyboard | - | Small |

### Checklist
- [ ] Single card accordion works
- [ ] Dropdown selection works
- [ ] Keyboard + CTA not overlapping
- [ ] Scroll works (wheel/drag)
- [ ] Input/chip styles consistent
- [ ] Flow completable: Names → Genre → Preview → Generate

## Implementation Files

- `client/src/components/MyDeluHome.tsx` - Main component with `useViewportState()` hook
- `client/src/index.css` - CSS token system with media queries
- `shared/scrollLock.ts` - Single scroll lock manager
