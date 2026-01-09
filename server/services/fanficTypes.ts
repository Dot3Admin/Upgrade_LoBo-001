/**
 * 📖 V154.0 Fanfic Types - 공유 타입 정의
 * 순환 의존성 방지를 위한 별도 타입 모듈
 */

export type FanficTone = 
  | 'fluff'
  | 'angst'
  | 'crack'
  | 'dark'
  | 'romantic'
  | 'dramatic'
  | 'sensual';

export type FanficStyle = 
  | 'descriptive'
  | 'dialogue'
  | 'internal'
  | 'cinematic'
  | 'poetic'
  | 'minimalist';

export type FanficPlot = 
  | 'slice_of_life'
  | 'conflict'
  | 'revelation'
  | 'reunion'
  | 'farewell'
  | 'confession'
  | 'misunderstanding';

export type FanficGenre = 
  | 'romance'
  | 'bromance'
  | 'friendship'
  | 'rivalry'
  | 'family'
  | 'enemies'
  | 'forbidden';

export type FanficTrope = 
  | 'hurt_comfort'
  | 'fake_dating'
  | 'jealousy'
  | 'amnesia'
  | 'soulmate'
  | 'time_loop'
  | 'role_reversal'
  | 'secret_identity'
  | 'childhood_friends'
  | 'love_triangle';

export interface FanficOptions {
  tone?: FanficTone | FanficTone[];
  style?: FanficStyle | FanficStyle[];
  plot?: FanficPlot | FanficPlot[];
  genre?: FanficGenre;
  trope?: FanficTrope | FanficTrope[];
  adultContent?: boolean;
}
