import { describe, it, expect, beforeEach } from "vitest";
import { stringAsciiCV, uintCV, boolCV, listCV, tupleCV, optionalCV, principalCV } from "@stacks/transactions";

const ERR_INVALID_HASH = 1000;
const ERR_ALREADY_EXISTS = 1001;
const ERR_NOT_PAID = 1002;
const ERR_ALREADY_VERIFIED = 1003;
const ERR_INVALID_TITLE = 1004;
const ERR_INVALID_DESCRIPTION = 1005;
const ERR_INVALID_LANGUAGE = 1006;
const ERR_INVALID_TAGS = 1007;
const ERR_NOT_OWNER = 1008;
const ERR_INVALID_STATUS = 1009;
const ERR_VOTE_ONGOING = 1010;
const ERR_INSUFFICIENT_FUNDS = 1011;
const ERR_INVALID_AMOUNT = 1012;
const ERR_MAX_TAGS_EXCEEDED = 1013;
const ERR_MIN_TAGS_REQUIRED = 1014;
const ERR_DUPLICATE_TAG = 1015;
const ERR_INVALID_TIMESTAMP = 1016;
const ERR_ENTRY_NOT_FOUND = 1017;
const ERR_INVALID_CALLER = 1018;
const ERR_AUTHORITY_NOT_SET = 1019;
const ERR_INVALID_AUTHORITY = 1020;
const ERR_MAX_ENTRIES_EXCEEDED = 1021;
const ERR_INVALID_METADATA = 1022;
const ERR_UPDATE_NOT_ALLOWED = 1023;
const ERR_INVALID_UPDATE_PARAM = 1024;
const ERR_PENDING_UPDATE = 1025;
const ERR_VOTE_THRESHOLD_NOT_MET = 1026;
const ERR_INVALID_VOTE = 1027;
const ERR_ALREADY_VOTED = 1028;
const ERR_VOTE_EXPIRED = 1029;
const ERR_INVALID_CURATOR = 1030;

interface Entry {
  hash: string;
  owner: string;
  title: string;
  description: string;
  language: string;
  culturalTags: string[];
  timestamp: number;
  status: string;
  votesFor: number;
  votesAgainst: number;
  totalStaked: number;
  voteStart: number;
  voteEnd: number;
}

interface EntryUpdate {
  newTitle: string;
  newDescription: string;
  newTags: string[];
  updateTimestamp: number;
  updater: string;
  status: string;
}

interface FeeRecord {
  paid: boolean;
  amount: number;
}

interface VoterRecord {
  vote: boolean;
  stake: number;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class SubmissionRegistryMock {
  state: {
    nextEntryId: number;
    maxEntries: number;
    submissionFee: number;
    authorityContract: string | null;
    voteDuration: number;
    minVotesRequired: number;
    maxTagsPerEntry: number;
    minTagsPerEntry: number;
    entries: Map<number, Entry>;
    updates: Map<number, EntryUpdate>;
    fees: Map<number, FeeRecord>;
    voters: Map<string, VoterRecord>;
  } = {
    nextEntryId: 0,
    maxEntries: 100000,
    submissionFee: 1,
    authorityContract: null,
    voteDuration: 144,
    minVotesRequired: 3,
    maxTagsPerEntry: 10,
    minTagsPerEntry: 1,
    entries: new Map(),
    updates: new Map(),
    fees: new Map(),
    voters: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";
  tokenTransfers: Array<{ amount: number; from: string; to: string }> = [];
  stakingCalls: Array<{ amount: number }> = [];
  votingStarts: Array<{ id: number }> = [];
  rewardDistributions: Array<{ id: number; owner: string }> = [];
  nftMints: Array<{ id: number; owner: string }> = [];
  fundDeposits: Array<{ id: number }> = [];

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      nextEntryId: 0,
      maxEntries: 100000,
      submissionFee: 1,
      authorityContract: null,
      voteDuration: 144,
      minVotesRequired: 3,
      maxTagsPerEntry: 10,
      minTagsPerEntry: 1,
      entries: new Map(),
      updates: new Map(),
      fees: new Map(),
      voters: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
    this.tokenTransfers = [];
    this.stakingCalls = [];
    this.votingStarts = [];
    this.rewardDistributions = [];
    this.nftMints = [];
    this.fundDeposits = [];
  }

  setAuthorityContract(contractPrincipal: string): Result<boolean> {
    if (contractPrincipal === "SP000000000000000000002Q6VF78") {
      return { ok: false, value: false };
    }
    if (this.state.authorityContract !== null) {
      return { ok: false, value: false };
    }
    this.state.authorityContract = contractPrincipal;
    return { ok: true, value: true };
  }

  setSubmissionFee(newFee: number): Result<boolean> {
    if (newFee <= 0) return { ok: false, value: false };
    if (!this.state.authorityContract) return { ok: false, value: false };
    this.state.submissionFee = newFee;
    return { ok: true, value: true };
  }

  setVoteDuration(newDuration: number): Result<boolean> {
    if (newDuration <= 0) return { ok: false, value: false };
    if (!this.state.authorityContract) return { ok: false, value: false };
    this.state.voteDuration = newDuration;
    return { ok: true, value: true };
  }

  setMinVotesRequired(newMin: number): Result<boolean> {
    if (newMin <= 0) return { ok: false, value: false };
    if (!this.state.authorityContract) return { ok: false, value: false };
    this.state.minVotesRequired = newMin;
    return { ok: true, value: true };
  }

  submitFolklore(
    hash: string,
    title: string,
    description: string,
    language: string,
    tags: string[]
  ): Result<number> {
    const id = this.state.nextEntryId;
    if (id >= this.state.maxEntries) return { ok: false, value: ERR_MAX_ENTRIES_EXCEEDED };
    if (hash.length !== 64) return { ok: false, value: ERR_INVALID_HASH };
    if (title.length === 0 || title.length > 100) return { ok: false, value: ERR_INVALID_TITLE };
    if (description.length === 0 || description.length > 500) return { ok: false, value: ERR_INVALID_DESCRIPTION };
    if (language.length === 0 || language.length > 10) return { ok: false, value: ERR_INVALID_LANGUAGE };
    if (tags.length < this.state.minTagsPerEntry || tags.length > this.state.maxTagsPerEntry) return { ok: false, value: ERR_INVALID_TAGS };
    if (this.state.entries.has(id)) return { ok: false, value: ERR_ALREADY_EXISTS };
    this.tokenTransfers.push({ amount: this.state.submissionFee, from: this.caller, to: "contract" });
    const entry: Entry = {
      hash,
      owner: this.caller,
      title,
      description,
      language,
      culturalTags: tags,
      timestamp: this.blockHeight,
      status: "pending",
      votesFor: 0,
      votesAgainst: 0,
      totalStaked: 0,
      voteStart: this.blockHeight,
      voteEnd: this.blockHeight + this.state.voteDuration,
    };
    this.state.entries.set(id, entry);
    this.state.fees.set(id, { paid: true, amount: this.state.submissionFee });
    this.votingStarts.push({ id });
    this.state.nextEntryId++;
    return { ok: true, value: id };
  }

  voteOnEntry(id: number, approve: boolean, stakeAmount: number): Result<boolean> {
    const entry = this.state.entries.get(id);
    if (!entry) return { ok: false, value: false };
    if (entry.status !== "pending") return { ok: false, value: false };
    if (this.blockHeight < entry.voteStart) return { ok: false, value: false };
    if (this.blockHeight > entry.voteEnd) return { ok: false, value: false };
    const voterKey = `${id}-${this.caller}`;
    if (this.state.voters.has(voterKey)) return { ok: false, value: false };
    if (stakeAmount <= 0) return { ok: false, value: false };
    this.stakingCalls.push({ amount: stakeAmount });
    this.state.voters.set(voterKey, { vote: approve, stake: stakeAmount });
    const updated: Entry = {
      ...entry,
      votesFor: approve ? entry.votesFor + 1 : entry.votesFor,
      votesAgainst: approve ? entry.votesAgainst : entry.votesAgainst + 1,
      totalStaked: entry.totalStaked + stakeAmount,
    };
    this.state.entries.set(id, updated);
    return { ok: true, value: true };
  }

  finalizeVerification(id: number): Result<boolean> {
    const entry = this.state.entries.get(id);
    if (!entry) return { ok: false, value: false };
    if (this.blockHeight <= entry.voteEnd) return { ok: false, value: false };
    if (entry.status !== "pending") return { ok: false, value: false };
    const approved = entry.votesFor >= this.state.minVotesRequired;
    const updated: Entry = { ...entry, status: approved ? "approved" : "rejected" };
    this.state.entries.set(id, updated);
    if (approved) {
      this.rewardDistributions.push({ id, owner: entry.owner });
      this.nftMints.push({ id, owner: entry.owner });
      this.fundDeposits.push({ id });
      return { ok: true, value: true };
    } else {
      const fee = this.state.fees.get(id);
      if (!fee) return { ok: false, value: false };
      this.tokenTransfers.push({ amount: fee.amount, from: "contract", to: entry.owner });
      return { ok: true, value: false };
    }
  }

  requestUpdate(id: number, newTitle: string, newDescription: string, newTags: string[]): Result<boolean> {
    const entry = this.state.entries.get(id);
    if (!entry) return { ok: false, value: false };
    if (entry.owner !== this.caller) return { ok: false, value: false };
    if (entry.status !== "approved") return { ok: false, value: false };
    if (newTitle.length === 0 || newTitle.length > 100) return { ok: false, value: false };
    if (newDescription.length === 0 || newDescription.length > 500) return { ok: false, value: false };
    if (newTags.length < this.state.minTagsPerEntry || newTags.length > this.state.maxTagsPerEntry) return { ok: false, value: false };
    if (this.state.updates.has(id)) return { ok: false, value: false };
    const update: EntryUpdate = {
      newTitle,
      newDescription,
      newTags,
      updateTimestamp: this.blockHeight,
      updater: this.caller,
      status: "pending",
    };
    this.state.updates.set(id, update);
    return { ok: true, value: true };
  }

  approveUpdate(id: number): Result<boolean> {
    const update = this.state.updates.get(id);
    if (!update) return { ok: false, value: false };
    const entry = this.state.entries.get(id);
    if (!entry) return { ok: false, value: false };
    if (!this.state.authorityContract) return { ok: false, value: false };
    if (update.status !== "pending") return { ok: false, value: false };
    const updated: Entry = {
      ...entry,
      title: update.newTitle,
      description: update.newDescription,
      culturalTags: update.newTags,
      timestamp: this.blockHeight,
    };
    this.state.entries.set(id, updated);
    this.state.updates.delete(id);
    return { ok: true, value: true };
  }

  rejectUpdate(id: number): Result<boolean> {
    const update = this.state.updates.get(id);
    if (!update) return { ok: false, value: false };
    if (!this.state.authorityContract) return { ok: false, value: false };
    if (update.status !== "pending") return { ok: false, value: false };
    this.state.updates.delete(id);
    return { ok: true, value: true };
  }

  getEntry(id: number): Entry | null {
    return this.state.entries.get(id) || null;
  }

  getDashboardStats(): { totalEntries: number; pending: number; approved: number; rejected: number } {
    return { totalEntries: this.state.nextEntryId, pending: 0, approved: 0, rejected: 0 };
  }
}

describe("SubmissionRegistry", () => {
  let contract: SubmissionRegistryMock;

  beforeEach(() => {
    contract = new SubmissionRegistryMock();
    contract.reset();
  });

  it("submits folklore successfully", () => {
    const result = contract.submitFolklore(
      "a".repeat(64),
      "Title",
      "Description",
      "EN",
      ["tag1", "tag2"]
    );
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);
    const entry = contract.getEntry(0);
    expect(entry?.title).toBe("Title");
    expect(contract.tokenTransfers).toEqual([{ amount: 1, from: "ST1TEST", to: "contract" }]);
    expect(contract.votingStarts).toEqual([{ id: 0 }]);
  });

  it("rejects invalid hash", () => {
    const result = contract.submitFolklore(
      "short",
      "Title",
      "Description",
      "EN",
      ["tag1"]
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_HASH);
  });

  it("votes on entry successfully", () => {
    contract.submitFolklore(
      "a".repeat(64),
      "Title",
      "Description",
      "EN",
      ["tag1"]
    );
    const result = contract.voteOnEntry(0, true, 10);
    expect(result.ok).toBe(true);
    const entry = contract.getEntry(0);
    expect(entry?.votesFor).toBe(1);
    expect(contract.stakingCalls).toEqual([{ amount: 10 }]);
  });

  it("finalizes verification rejected", () => {
    contract.submitFolklore(
      "a".repeat(64),
      "Title",
      "Description",
      "EN",
      ["tag1"]
    );
    contract.blockHeight = 145;
    const result = contract.finalizeVerification(0);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(false);
    const entry = contract.getEntry(0);
    expect(entry?.status).toBe("rejected");
    expect(contract.tokenTransfers.length).toBe(2); 
  });

  it("sets submission fee successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.setSubmissionFee(2);
    expect(result.ok).toBe(true);
    expect(contract.state.submissionFee).toBe(2);
  });

  it("sets vote duration successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.setVoteDuration(200);
    expect(result.ok).toBe(true);
    expect(contract.state.voteDuration).toBe(200);
  });

  it("sets min votes required successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.setMinVotesRequired(5);
    expect(result.ok).toBe(true);
    expect(contract.state.minVotesRequired).toBe(5);
  });

  it("rejects submission with max entries exceeded", () => {
    contract.state.maxEntries = 0;
    const result = contract.submitFolklore(
      "a".repeat(64),
      "Title",
      "Description",
      "EN",
      ["tag1"]
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_MAX_ENTRIES_EXCEEDED);
  });

  it("rejects vote on non-pending entry", () => {
    contract.submitFolklore(
      "a".repeat(64),
      "Title",
      "Description",
      "EN",
      ["tag1"]
    );
    contract.blockHeight = 145;
    contract.finalizeVerification(0);
    const result = contract.voteOnEntry(0, true, 10);
    expect(result.ok).toBe(false);
  });

  it("rejects finalize before vote end", () => {
    contract.submitFolklore(
      "a".repeat(64),
      "Title",
      "Description",
      "EN",
      ["tag1"]
    );
    const result = contract.finalizeVerification(0);
    expect(result.ok).toBe(false);
  });

  it("rejects update request by non-owner", () => {
    contract.submitFolklore(
      "a".repeat(64),
      "Title",
      "Description",
      "EN",
      ["tag1"]
    );
    contract.blockHeight = 145;
    contract.finalizeVerification(0);
    contract.caller = "ST3FAKE";
    const result = contract.requestUpdate(0, "New", "New", ["new"]);
    expect(result.ok).toBe(false);
  });

  it("rejects approve update without authority", () => {
    contract.submitFolklore(
      "a".repeat(64),
      "Title",
      "Description",
      "EN",
      ["tag1"]
    );
    contract.blockHeight = 145;
    contract.finalizeVerification(0);
    contract.requestUpdate(0, "New", "New", ["new"]);
    const result = contract.approveUpdate(0);
    expect(result.ok).toBe(false);
  });
});