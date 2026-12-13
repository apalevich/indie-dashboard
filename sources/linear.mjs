// Linear: your open assigned issues for the matrix. The bot can create, edit and complete them.
import { getJson, memo } from "../load.mjs";
import { dueFor, importanceOf, priorityFor, today, urgencyOf } from "./scale.mjs";

// 1 Urgent, 2 High, 3 Medium, 0 No priority (the middle), 4 Low.
const PRIORITY = [[1, 10], [2, 8], [3, 6], [0, 5], [4, 3]];
const ISSUE = "id title priority dueDate";

export const linearTask = (issue, day = today()) =>
  ({ id: issue.id, name: issue.title, i: importanceOf(PRIORITY, issue.priority), u: urgencyOf(issue.dueDate, day) });

export function linearChange({ name, i, u }, day = today()) {
  return {
    ...(name !== undefined && { title: name }),
    ...(i !== undefined && { priority: priorityFor(PRIORITY, i) }),
    ...(u !== undefined && { dueDate: dueFor(u, day) }),
  };
}

/** `key`: a personal API key. `team`: the team key (e.g. "ENG") new issues go to. */
export function linear({ key, team, name = "Linear" } = {}) {
  async function gql(query, variables) {
    if (!key) throw new Error("no API key");
    const body = await getJson("https://api.linear.app/graphql", {
      method: "POST",
      headers: { Authorization: key, "Content-Type": "application/json" },
      body: JSON.stringify({ query, variables }),
    });
    if (body.errors?.length) throw new Error(`Linear: ${body.errors[0].message}`);
    return body.data;
  }
  const me = memo(async () => {
    if (!team) throw new Error("set team (its key, e.g. ENG) to add issues");
    const data = await gql(`query($team: String!) { viewer { id } teams(filter: { key: { eq: $team } }) { nodes { id } } }`, { team });
    if (!data.teams.nodes.length) throw new Error(`no team with key ${team}`);
    return { assigneeId: data.viewer.id, teamId: data.teams.nodes[0].id };
  }, Infinity);
  const update = async (id, input) =>
    linearTask((await gql(`mutation($id: String!, $input: IssueUpdateInput!) { issueUpdate(id: $id, input: $input) { issue { ${ISSUE} } } }`,
      { id, input })).issueUpdate.issue);
  return {
    name,
    async tasks() {
      const out = [];
      let after = null;
      do {
        const data = await gql(`query($after: String) { issues(first: 100, after: $after, filter: {
          assignee: { isMe: { eq: true } }, state: { type: { nin: ["completed", "canceled"] } } }) {
          nodes { ${ISSUE} } pageInfo { hasNextPage endCursor } } }`, { after });
        out.push(...data.issues.nodes);
        after = data.issues.pageInfo.hasNextPage ? data.issues.pageInfo.endCursor : null;
      } while (after);
      const day = today();
      return out.map((issue) => linearTask(issue, day));
    },
    async addTask(task) {
      const input = { ...(await me()), ...linearChange(task) };
      return linearTask((await gql(`mutation($input: IssueCreateInput!) { issueCreate(input: $input) { issue { ${ISSUE} } } }`, { input })).issueCreate.issue);
    },
    updateTask: (id, change) => update(id, linearChange(change)),
    async doneTask(id) {
      const { issue } = await gql(`query($id: String!) { issue(id: $id) { team { states(filter: { type: { eq: "completed" } }) { nodes { id } } } } }`, { id });
      const done = issue.team.states.nodes[0];
      if (!done) throw new Error("this team has no completed state");
      return update(id, { stateId: done.id });
    },
  };
}
