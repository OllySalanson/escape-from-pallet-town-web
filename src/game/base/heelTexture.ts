import type Phaser from 'phaser';
import { publicAssetUrl } from '../publicAssetUrl';
import { followerAssetPath, followerTextureKey, PARTNER_FRAME, type FollowerSpeciesId } from './partner';

/**
 * The sheet a partner at somebody's heel walks in. A shiny one's colours are
 * not loaded with the game (`world/raidFollower.ts`), so the first sight of one
 * asks for its sheet (once: `asked` is whoever's asking) and walks it in
 * ordinary colours until it comes, as this player's own does when a sheet never
 * arrives.
 */
export function heelTexture(scene: Phaser.Scene, species: FollowerSpeciesId, shiny: boolean, asked: Set<string>): string {
  const plain = followerTextureKey(species);
  if (!shiny) {
    return plain;
  }
  const key = followerTextureKey(species, true);
  if (scene.textures.exists(key)) {
    return key;
  }
  if (!asked.has(key)) {
    asked.add(key);
    scene.load.spritesheet(key, publicAssetUrl(followerAssetPath(species, true)), { frameWidth: PARTNER_FRAME, frameHeight: PARTNER_FRAME });
    scene.load.start();
  }
  return plain;
}
