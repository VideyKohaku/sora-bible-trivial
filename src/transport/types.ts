import { GamePack, GameState, PlayerState } from '../game/types';

export type CommandKind = 'choose_difficulty' | 'submit_answer' | 'request_roll' | 'select_target';

export interface RoomCommand {
  id: string;
  room_id: string;
  player_id: string;
  turn_number: number;
  kind: CommandKind;
  payload: Record<string, unknown>;
  status: 'pending' | 'processed' | 'rejected';
  client_request_id: string;
  created_at: string;
}

export interface RoomBundle {
  id: string;
  code: string;
  stateVersion: number;
  packSnapshot: GamePack;
  gameState: GameState;
}

export interface SubscribeArgs {
  roomId: string;
  code: string;
  playerId?: string;
  onState: (state: GameState) => void;
  onCommand?: (command: RoomCommand) => void;
  onPlayersChange?: (players: PlayerState[]) => void;
  onPresenceChange?: (onlinePlayerIds: Set<string>) => void;
}

export interface CreatedRoom extends RoomBundle {
  /** Returned once by the server for the display link (system design 13.3); null in Local mode. */
  displayKey: string | null;
}

// System design 11.3.
export interface RoomTransport {
  modeLabel: string;
  createRoom(params: {
    code: string;
    hostToken: string;
    packSnapshot: GamePack;
    initialState: GameState;
  }): Promise<CreatedRoom>;
  getRoom(code: string): Promise<RoomBundle | null>;
  /** Milliseconds since epoch on the server clock. */
  serverNow(): Promise<number>;
  /** Lets this browser receive the room's broadcasts as a Display. */
  joinAsDisplay(code: string, displayKey: string): Promise<void>;
  commitState(params: {
    roomId: string;
    code: string;
    hostToken: string;
    expectedVersion: number;
    nextState: GameState;
    processedCommandIds?: string[];
    rejectedCommandIds?: string[];
  }): Promise<GameState>;
  joinAsPlayer(params: { roomId: string; code: string; teamId: string; name: string }): Promise<PlayerState>;
  kickPlayer(params: { roomId: string; code: string; hostToken: string; playerId: string }): Promise<void>;
  sendCommand(params: {
    roomId: string;
    code: string;
    playerId: string;
    turnNumber: number;
    kind: CommandKind;
    payload: Record<string, unknown>;
  }): Promise<void>;
  fetchPendingCommands(roomId: string, code: string): Promise<RoomCommand[]>;
  subscribe(args: SubscribeArgs): () => void;
}
