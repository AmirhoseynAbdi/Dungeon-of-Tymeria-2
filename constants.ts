import { INITIAL_WORLD_NODES } from './static/worldData';
import { GENERATED_ASSETS } from './services/assetService';

const _ASSET_PLACEHOLDERS = {
  avatar: GENERATED_ASSETS.valerius,
  worldMap: GENERATED_ASSETS.realmBackdrop,
};

export { INITIAL_WORLD_NODES, _ASSET_PLACEHOLDERS as ASSET_PLACEHOLDERS };
