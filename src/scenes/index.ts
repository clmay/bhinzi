// Each place is fetched only when a coffee from there is brewed.
import type { SceneId } from '../origin';
import type { Scene } from './scene';

const LOAD: Record<SceneId, () => Promise<{ default: Scene }>> = {
  savanna: () => import('./savanna'),
  highlands: () => import('./highlands'),
  cloudforest: () => import('./cloudforest'),
  andes: () => import('./andes'),
  cerrado: () => import('./cerrado'),
  rainforest: () => import('./rainforest'),
  asia: () => import('./asia'),
  newguinea: () => import('./newguinea'),
};
export const loadScene = (id: SceneId): Promise<Scene> => LOAD[id]().then((m) => m.default);
