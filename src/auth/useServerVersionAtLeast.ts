import { useContext } from "react";
import ServerVersionContext from "./contexts/ServerVersionContext";

/**
 * Whether the server version (from the JWT) is at least `minVersion`.
 * Only re-renders the caller when the version changes. For "render this or nothing", prefer withVersionCheck.
 */
const useServerVersionAtLeast = (minVersion: number) =>
  useContext(ServerVersionContext) >= minVersion;

export default useServerVersionAtLeast;
