import { memo, useContext } from "react";
import type { ComponentType } from "react";
import ServerVersionContext from "./contexts/ServerVersionContext";

/**
 * Only render `Component` if the server version (from the JWT) is at least `minVersion`;
 * otherwise render nothing.
 *
 * The version is known synchronously from the stored token, so there is no loading state:
 * users on older servers never see anything, users on newer servers get the component straight away.
 * The wrapper subscribes only to ServerVersionContext (a number), so it re-renders only when the
 * version changes or its own props change.
 */
function withVersionCheck<P extends object>(
  minVersion: number,
  Component: ComponentType<P>
) {
  const VersionChecked = (props: P) => {
    const serverVersion = useContext(ServerVersionContext);
    return serverVersion >= minVersion ? <Component {...props} /> : null;
  };
  VersionChecked.displayName = `withVersionCheck(${minVersion}, ${
    Component.displayName || Component.name || "Component"
  })`;
  return memo(VersionChecked);
}

export default withVersionCheck;
