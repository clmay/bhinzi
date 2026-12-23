// Each place is fetched only when a coffee from there is brewed.
import type { SceneId } from '../origin';
import type { Scene } from './scene';

const LOAD: Record<SceneId, () => Promise<{ default: Scene }>> = {
  farm: () => import('./farm'),
  savanna: () => import('./savanna'),
  congo: () => import('./congo'),
  highlands: () => import('./highlands'),
  arabia: () => import('./arabia'),
  madagascar: () => import('./madagascar'),
  cloudforest: () => import('./cloudforest'),
  caribbean: () => import('./caribbean'),
  andes: () => import('./andes'),
  cerrado: () => import('./cerrado'),
  indonesia: () => import('./indonesia'),
  wallacea: () => import('./wallacea'),
  asia: () => import('./asia'),
  newguinea: () => import('./newguinea'),
  hawaii: () => import('./hawaii'),
};
export const loadScene = (id: SceneId): Promise<Scene> => LOAD[id]().then((m) => m.default);
