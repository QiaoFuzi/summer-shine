/**
 * Data-access barrel. Callers keep importing from `@/lib/data`, while the
 * implementations are grouped by domain in this folder.
 */
export * from './users';
export * from './preferences';
export * from './circles';
export * from './collections';
export * from './documents';
export * from './versions';
export * from './shares';
export * from './activity';
export * from './stats';
