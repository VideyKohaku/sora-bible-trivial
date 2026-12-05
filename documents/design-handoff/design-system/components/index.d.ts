import type * as React from 'react';
export type TeamNumber = 1 | 2 | 3 | 4 | 5 | 6;
export type IconName = 'star' | 'question' | 'flag' | 'phone' | 'upload' | 'users' | 'clock' | 'gift' | 'alert' | 'check' | 'cross';
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> { variant?: 'primary' | 'secondary' | 'lead' | 'danger'; size?: 'md' | 'lg'; icon?: IconName; block?: boolean }
export declare function Button(props: ButtonProps): React.ReactElement;
export interface PanelProps { title?: string; icon?: IconName; tone?: 'plain' | 'sun' | 'berry' | 'grass'; className?: string; children?: React.ReactNode }
export declare function Panel(props: PanelProps): React.ReactElement;
export interface IconProps { name: IconName; size?: 12 | 24 | 48 | number; title?: string; className?: string }
export declare function Icon(props: IconProps): React.ReactElement | null;
export interface RoomCodeProps { code: string; label?: string; hint?: string }
export declare function RoomCode(props: RoomCodeProps): React.ReactElement;
export interface TeamRef { team: TeamNumber; name?: string; avatar?: string; glyph?: string }
export interface TeamTokenProps extends TeamRef { size?: 32 | 64 | number }
export declare function TeamToken(props: TeamTokenProps): React.ReactElement;
export interface TeamChipProps { team: TeamNumber; name: string; avatar?: string; glyph?: string; motto?: string; score?: number; active?: boolean }
export declare function TeamChip(props: TeamChipProps): React.ReactElement;
export interface BoardTileProps { index: number; kind?: 'normal' | 'point' | 'chance' | 'challenge' | 'room' | 'rest' | 'start' | 'gate' | 'finish'; teams?: Array<TeamRef | TeamNumber>; activeTeam?: TeamNumber; highlight?: boolean; label?: string; labelPosition?: 'top' | 'bottom'; pawns?: 'edge' | 'inside'; icon?: IconName; iconSrc?: string }
export declare function BoardTile(props: BoardTileProps): React.ReactElement;
export interface TileLegendProps { open?: boolean; variant?: 'full' | 'compact'; kinds?: Array<'start' | 'point' | 'chance' | 'challenge' | 'room' | 'rest' | 'gate' | 'finish'>; title?: string; finishIconSrc?: string }
export declare function TileLegend(props: TileLegendProps): React.ReactElement;
export interface StarPathProps { count?: 6 | 4; result?: number; leading?: boolean; runId?: string | number; duration?: number; glow?: number; caption?: boolean; idleText?: string; icon?: IconName; iconSrc?: string; onDone?: (result: number) => void }
export declare function StarPath(props: StarPathProps): React.ReactElement;
export interface TimerProps { total: number; remaining: number; segments?: number }
export declare function Timer(props: TimerProps): React.ReactElement;
export interface AnswerButtonProps { letter: 'A' | 'B' | 'C' | 'D' | string; state?: 'idle' | 'selected' | 'correct' | 'wrong' | 'disabled'; onClick?: () => void; children?: React.ReactNode }
export declare function AnswerButton(props: AnswerButtonProps): React.ReactElement;
export interface PackDropProps { state?: 'empty' | 'ready' | 'error'; fileName?: string; title?: string; message?: string; accept?: string; onFile?: (e: React.ChangeEvent<HTMLInputElement>) => void }
export declare function PackDrop(props: PackDropProps): React.ReactElement;
declare global { interface Window { Sbt: { Button: typeof Button; Panel: typeof Panel; Icon: typeof Icon; RoomCode: typeof RoomCode; TeamChip: typeof TeamChip; BoardTile: typeof BoardTile; TileLegend: typeof TileLegend; StarPath: typeof StarPath; Timer: typeof Timer; AnswerButton: typeof AnswerButton; PackDrop: typeof PackDrop } } }
