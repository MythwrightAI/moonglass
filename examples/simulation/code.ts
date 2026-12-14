// What an app hands the Simulation template by code (decision 0124): the wood's model and its 2D stage. The default
// export is what `scripts/template.mjs simulation --code examples/simulation/code.ts` bundles into the one file.

import type { SimCode } from '../../src/core/simstage.ts';
import { woodStage } from './stage.ts';
import type { WoodState } from './wood.ts';
import { woodModel } from './wood.ts';

export const wood: SimCode<WoodState> = { model: woodModel, stage: woodStage };

export default wood;
