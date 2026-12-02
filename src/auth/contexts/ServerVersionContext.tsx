import { createContext } from "react";

/** Version assumed when the server does not report one (servers predating versioning). */
export const DEFAULT_SERVER_VERSION = 0.1;

/**
 * Server version read from the JWT. Kept in its own context (with a primitive value) so that
 * version-gated components only re-render when the version itself changes, rather than on every
 * SessionContext update.
 */
const ServerVersionContext = createContext<number>(DEFAULT_SERVER_VERSION);

export default ServerVersionContext;
