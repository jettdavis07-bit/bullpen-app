/**
 * Buyouts. `runLbo` works out a whole deal in a fraction of a millisecond and hands back every number a table or a picture needs.
 * In `lbo/`: types, debt (the layers and terms to start from), entry (sources and uses), run (the years), exit (who gets what),
 * explain (where the gain came from, what to worry about), solve (the most to pay, tables) and paper (the pencil version).
 */
export * from './lbo/types';
export { DEBT_KINDS, loan, type KindInfo } from './lbo/debt';
export { runLbo } from './lbo/deal';
export { lenders, type LenderReturn } from './lbo/exit';
export { LIMITS } from './lbo/run';
export { roomIn, valueBridge, warnings, type BridgeId, type BridgePart, type ValueBridge, type Warning, type WarningId } from './lbo/explain';
export { KNOBS, sensitivity, solveEntry, solveFor, solveLeverage, type Axis, type EntryAnswer, type Knob, type KnobId, type LeverageAnswer } from './lbo/solve';
export { paperLbo, type PaperLbo, type PaperYear } from './lbo/paper';
