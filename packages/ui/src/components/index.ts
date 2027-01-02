// Dashboard components (ProcessMap, RenewalCountdown): GemsForge/ui#98. The rest of the dashboard kit: GemsForge/ui#120.
// Modules marked 'use client' (hooks, context, event handlers, React Aria) are client components; the rest,
// and the pure helpers (each component's helpers.ts), are server-safe, so a React Server Component can
// import this barrel (GemsForge/ui#129).
// Base components (GemsForge/ui#7), form building blocks without a form library (GemsForge/ui#9) and GemsForge variants (GemsForge/ui#8). Each folder has a contract of
// the same name in ../../contracts; variants extend a base contract.
export { AppShell, AppShellActions } from './AppShell/index.js';
export type { AppShellLinkProps, AppShellNavGroup, AppShellNavItem, AppShellProps, AppShellVariant } from './AppShell/index.js';
export { Breadcrumb } from './Breadcrumb/index.js';
export type { BreadcrumbItem, BreadcrumbLinkProps, BreadcrumbProps } from './Breadcrumb/index.js';
export { Button } from './Button/index.js';
export type { ButtonProps, ButtonTone, ButtonVariant } from './Button/index.js';
export { Card } from './Card/index.js';
export type { CardElement, CardProps, CardVariant } from './Card/index.js';
export { Dialog } from './Dialog/index.js';
export type { DialogProps } from './Dialog/index.js';
export { ErrorSummary } from './ErrorSummary/index.js';
export type { ErrorSummaryItem, ErrorSummaryProps } from './ErrorSummary/index.js';
export { Field } from './Field/index.js';
export type { FieldControlProps, FieldProps } from './Field/index.js';
export { FieldGroup } from './FieldGroup/index.js';
export type { FieldGroupProps } from './FieldGroup/index.js';
export { FormActions } from './FormActions/index.js';
export type { FormActionsProps } from './FormActions/index.js';
export { Icon } from './Icon/index.js';
export type { IconProps } from './Icon/index.js';
export { IconButton } from './IconButton/index.js';
export type { IconButtonProps, IconButtonVariant } from './IconButton/index.js';
export { ProcessMap } from './ProcessMap/index.js';
export { processMapReach } from './ProcessMap/helpers.js';
export type { ProcessMapColumn, ProcessMapDetail, ProcessMapIcon, ProcessMapLink, ProcessMapNode, ProcessMapProps, ProcessMapStatus, ProcessMapStatusLabel } from './ProcessMap/index.js';
export { RenewalCountdown } from './RenewalCountdown/index.js';
export { DEFAULT_RENEWAL_THRESHOLDS, formatRenewalDate, renewalStatus, isCalendarDate, todayIn } from './RenewalCountdown/helpers.js';
export type { RenewalCountdownProps, RenewalLevel, RenewalState, RenewalThresholds } from './RenewalCountdown/index.js';
export { SegmentedToggle } from './SegmentedToggle/index.js';
export type { SegmentedToggleOption, SegmentedToggleProps } from './SegmentedToggle/index.js';
export { EditableText } from './EditableText/index.js';
export type { EditableTextProps } from './EditableText/index.js';
export { EditSurface } from './EditSurface/index.js';
export type { EditSurfaceProps } from './EditSurface/index.js';
export { Workspace } from './Workspace/index.js';
export type { WorkspaceProps, WorkspaceSection } from './Workspace/index.js';
export { Tag } from './Tag/index.js';
export type { TagProps, TagTone } from './Tag/index.js';
export { TagGroup } from './TagGroup/index.js';
export type { TagGroupItem, TagGroupProps } from './TagGroup/index.js';
export { TextField } from './TextField/index.js';
export type { TextFieldKind, TextFieldProps } from './TextField/index.js';
// Dashboard kit parts (GemsForge/ui#120)
export { BarList } from './BarList/index.js';
export type { BarListProps, BarListRow } from './BarList/index.js';
export { DayRail } from './DayRail/index.js';
export type { DayRailEvent, DayRailProps, DayRailTone } from './DayRail/index.js';
export { DayTimeline } from './DayTimeline/index.js';
export type { DayTimelineProps } from './DayTimeline/index.js';
export { SectionHeading } from './SectionHeading/index.js';
export type { SectionHeadingProps } from './SectionHeading/index.js';
export { SectionNav } from './SectionNav/index.js';
export type { SectionNavItem, SectionNavProps } from './SectionNav/index.js';
export { StatTile } from './StatTile/index.js';
export type { StatTileProps } from './StatTile/index.js';
export { StatusCard } from './StatusCard/index.js';
export type { StatusCardFact, StatusCardProps } from './StatusCard/index.js';
export { StatusKey } from './StatusKey/index.js';
export type { StatusKeyProps } from './StatusKey/index.js';
export { StatusPill } from './StatusPill/index.js';
export type { StatusPillProps } from './StatusPill/index.js';
export { StepList } from './StepList/index.js';
export type { StepListProps, StepListStep } from './StepList/index.js';
export { TimeBadge } from './TimeBadge/index.js';
export type { TimeBadgeProps } from './TimeBadge/index.js';
export { WhoTag } from './WhoTag/index.js';
export type { WhoTagProps } from './WhoTag/index.js';
// Project notebook parts (GemsForge/ui#149)
export { DEFAULT_SLOT_WORDS, SlotTree } from './SlotTree/index.js';
export type { Slot, SlotBranch, SlotTreeProps } from './SlotTree/index.js';
export { StatusTable } from './StatusTable/index.js';
export { DEFAULT_TONE_WORDS } from './StatusTable/helpers.js';
export type { StatusTableCell, StatusTableCellObject, StatusTableColumn, StatusTableGroup, StatusTableProps, StatusTableRow } from './StatusTable/index.js';
// Collapsible checklist (GemsForge/ui#158)
export { Checklist } from './Checklist/index.js';
export { checklistSummary } from './Checklist/helpers.js';
export type { ChecklistItem, ChecklistProps } from './Checklist/index.js';
export { Term } from './Term/index.js';
export type { TermProps } from './Term/index.js';
// Default screen look (GemsForge/ui#301)
export { AppLogo } from './AppLogo/index.js';
export type { AppLogoName, AppLogoProps } from './AppLogo/index.js';
export { FlowMap } from './FlowMap/index.js';
export type { FlowMapProps, FlowMapStep } from './FlowMap/index.js';
export { Initials, initialsOf } from './Initials/index.js';
export type { InitialsProps } from './Initials/index.js';
export { ItemLabel } from './ItemLabel/index.js';
export type { ItemLabelProps } from './ItemLabel/index.js';
export { KIND_COLORS, KindIcon } from './KindIcon/index.js';
export type { KindColor, KindIconProps } from './KindIcon/index.js';
export { WorkBoard } from './WorkBoard/index.js';
export type { WorkBoardProps } from './WorkBoard/index.js';
export { NextUp } from './NextUp/index.js';
export type { NextUpCount, NextUpProps } from './NextUp/index.js';
// Dashboard cards (GemsForge/ui#151)
export { Lanes } from './Lanes/index.js';
export type { Lane, LaneStep, LanesProps } from './Lanes/index.js';
export { MeterCard, meterWords } from './MeterCard/index.js';
export type { MeterCardProps, MeterState } from './MeterCard/index.js';
export { DEFAULT_QA_WORDS, QACard, QAGrid } from './QACard/index.js';
export type { QACardProps, QAGridProps, QATone } from './QACard/index.js';
export { DEFAULT_RECAP_TITLES, Recap } from './Recap/index.js';
export type { RecapColumn, RecapItem, RecapProps } from './Recap/index.js';
export { formatDayFirst, safeHref } from '../internal/cards.js';
export { formatClock, formatDuration, nextRuns, nowIn } from '../internal/time.js';
export type { ClockTime, NextRun, TimelineLane, WeekTime } from '../internal/time.js';
export type { DashIconName, DashStatus, DashStatusLabel, StatusTone } from '../internal/dashboard.js';
// GemsForge variants (opt-in signature style, G1 restrained spa)
export { BannerHeader } from './BannerHeader/index.js';
export type { BannerHeaderProps } from './BannerHeader/index.js';
export { GlowCard } from './GlowCard/index.js';
export type { GlowCardProps } from './GlowCard/index.js';
export { PrismMark } from './PrismMark/index.js';
export type { PrismMarkProps } from './PrismMark/index.js';
export { StageBoard } from './StageBoard/index.js';
export type { StageBoardProps, StageCell, StageRow, StageTone } from './StageBoard/index.js';
