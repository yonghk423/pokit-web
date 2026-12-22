import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
export function reader() {
  const postgres = process.env.VILLAGE_LOCAL_AUTH === "supabase";
  const key = process.env.VILLAGE_SUPABASE_PUBLISHABLE_KEY;
  const identity = randomUUID();
  let bearer;
  async function ticket(doc) {
    const base = "http://127.0.0.1:56321";
    const headers = { "Content-Type": "application/json" };
    if (!postgres) {
      const r = await fetch("http://127.0.0.1:3117/ticket", {
        method: "POST",
        headers,
        body: JSON.stringify({ identity, doc }),
      });
      assert.equal(r.status, 200);
      return r.json();
    }
    assert.ok(key);
    headers.apikey = key;
    if (!bearer) {
      const signup = await fetch(base + "/auth/v1/signup", {
        method: "POST",
        headers,
        body: '{"data":{}}',
      });
      assert.equal(signup.status, 200);
      const auth = await signup.json();
      assert.equal(auth.user.is_anonymous, true);
      bearer = auth.access_token;
    }
    const r = await fetch(base + "/rest/v1/rpc/issue_village_ticket", {
      method: "POST",
      headers: { ...headers, Authorization: "Bearer " + bearer },
      body: JSON.stringify({ document_id: doc }),
    });
    assert.equal(r.status, 200);
    return r.json();
  }
  ticket.deleteAnonymous = async (confirm) => {
    assert.ok(postgres && bearer);
    const r = await fetch(
      "http://127.0.0.1:56321/rest/v1/rpc/delete_my_daylight_account",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: key,
          Authorization: "Bearer " + bearer,
        },
        body: JSON.stringify({ confirm_deletion: confirm }),
      },
    );
    if (!r.ok)
      throw Error("Delete status " + r.status + " " + (await r.json()).code);
    return r.json();
  };
  return ticket;
}
