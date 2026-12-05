import type { LoadedDelivery } from "./load";
import { mergeOkOf, pullRequestOf, sameCommit } from "./pull-request";

/** The commit the review read: the verdict's, else the latest review run's. */
function reviewedCommit(loaded: LoadedDelivery, verdictCommit: string | null) {
  if (verdictCommit) return verdictCommit;
  const runs = [...loaded.reviews.values()].filter((r) => r.commit).sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime());
  return runs[0]?.commit ?? null;
}

/** The merge of this loop: the pull request, the commit reviewed, whether its head is that one, and the person's OK. */
export function mergeState(loaded: LoadedDelivery, verdictCommit: string | null) {
  const { events, delivery } = loaded;
  const pullRequest = pullRequestOf(events, delivery.loop);
  const reviewed = reviewedCommit(loaded, verdictCommit);
  const ok = mergeOkOf(events, delivery.loop, pullRequest?.head ?? null);
  return { pullRequest, reviewed, headReviewed: !!pullRequest && sameCommit(pullRequest.head, reviewed), ok };
}

/** The command that merges the pull request at the head reviewed (it refuses when the head moved), and the one after. */
export function mergeCommands(code: string, state: ReturnType<typeof mergeState>) {
  const pr = state.pullRequest;
  if (!pr) return { merge: null, record: `lastro dlv next ${code} --commit <merge commit> --ref <where it was merged>` };
  return { merge: `gh pr merge ${pr.number ?? pr.url} --merge --match-head-commit ${pr.head}`, record: `lastro dlv next ${code} --commit <merge commit> --ref ${pr.url}` };
}

/** How to undo the merge: what the pull request says, else reverting the merge commit once there is one. */
export function rollbackOf(loaded: LoadedDelivery, state: ReturnType<typeof mergeState>) {
  if (state.pullRequest?.rollback) return state.pullRequest.rollback;
  const merged = loaded.events.find((e) => e.kind === "merged" && e.loop === loaded.delivery.loop);
  return merged?.commit ? `git revert -m 1 ${merged.commit}` : "git revert -m 1 <merge commit>";
}
