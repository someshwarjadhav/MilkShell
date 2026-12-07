import { DPU } from "../http/dpuEndpoints";
import { plantId, send, userId } from "../http/sealedPost";
import { isObj, pick } from "../utils/loose";
import type { Party } from "../../data/dispatch";

/* Milk Purchase Party: AddMilkPurchaseParty (save). */

export interface PartyInput {
  name: string;
  mobile: string;
  email: string;
  address: string;
}

const idFromReply = (reply: unknown): string => {
  if (typeof reply === "number") return String(reply);
  if (typeof reply === "string") return /^\d+$/.test(reply.trim()) ? reply.trim() : "";
  if (!isObj(reply)) return "";
  const own = pick(reply, ["partyid", "id", "newid", "insertedid"]);
  if (own) return own;
  const inner = reply.data ?? reply.Data ?? reply.result ?? reply.Result;
  return inner === undefined ? "" : idFromReply(inner);
};

/** POST AddMilkPurchaseParty */
export async function addMilkPurchaseParty(
  p: PartyInput,
): Promise<{ message: string; party: Party }> {
  const body = {
    PlantId: plantId(),
    PartyName: p.name.trim(),
    MobileNo: p.mobile.trim(),
    Email: p.email.trim(),
    Address: p.address.trim(),
    CreatedBy: userId(),
  };
  const { message, reply } = await send(
    DPU.addMilkPurchaseParty,
    body,
    "Party save",
  );
  return {
    message: message || "Party added",
    party: {
      id: idFromReply(reply),
      name: body.PartyName,
      mobile: body.MobileNo,
      email: body.Email,
      address: body.Address,
    },
  };
}
