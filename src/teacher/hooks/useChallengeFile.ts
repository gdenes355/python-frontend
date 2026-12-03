import { useContext } from "react";
import { useQuery } from "@tanstack/react-query";
import IBookFetcher from "../../book/utils/IBookFetcher";
import BookNodeModel from "../../models/BookNodeModel";
import SessionContext from "../../auth/contexts/SessionContext";
import { absolutisePath } from "../../utils/pathTools";

export type ChallengeFileKind = "starter" | "solution";

/** Path of a challenge's starter code (`py`) or solution (`sol.file`), relative to the book. */
export const challengeFilePath = (
  node: BookNodeModel | undefined,
  kind: ChallengeFileKind
) => (kind === "starter" ? node?.py : node?.sol?.file);

/**
 * Fetch a challenge's starter code or solution through the book's fetcher (teachers may read solutions).
 * Only fetches when `enabled` (i.e. when the teacher asks to see it), and caches per file, so the
 * same challenge's files are shared by all result cards.
 */
const useChallengeFile = (
  bookFetcher: IBookFetcher | undefined,
  node: BookNodeModel | undefined,
  kind: ChallengeFileKind,
  enabled: boolean
) => {
  const sessionContext = useContext(SessionContext);
  const path = challengeFilePath(node, kind);
  const url =
    path && bookFetcher
      ? absolutisePath(
          path,
          node?.bookMainUrl || bookFetcher.getBookPathAbsolute()
        )
      : undefined;
  return useQuery<string, Error>({
    queryKey: ["challengeFile", url],
    queryFn: async () => {
      if (!bookFetcher || !url) {
        throw new Error(`No ${kind} code for this challenge`);
      }
      const resp = await bookFetcher.fetch(url, sessionContext);
      if (!resp.ok) {
        throw new Error(`Could not load the ${kind} code (${resp.status})`);
      }
      return await resp.text();
    },
    enabled: enabled && !!url,
    staleTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
};

export default useChallengeFile;
