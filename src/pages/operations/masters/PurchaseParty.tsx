import type * as React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Building2,
  Mail,
  MapPin,
  Phone,
  Search,
  Users,
  X,
} from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { DataTable, type Column } from "../../../components/ui/DataTable";
import { EmptyState } from "../../../components/ui/EmptyState";
import { TextField } from "../../../components/ui/Fields";
import { FormCard, FormSubmit } from "../../../components/ui/FormCard";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Panel } from "../../../components/ui/Panel";
import { StatCard } from "../../../components/ui/StatCard";
import { Toast } from "../../../components/ui/Toast";
import { EMAIL_RE, MOBILE_RE, type Party } from "../../../data/dispatch";
import { addMilkPurchaseParty } from "../../../services/master/milkPurchaseParty.api";
import { loadMilkPurchaseParties } from "../../../services/transaction/tankerDispatch.api";
import { useToast } from "../../../hooks/useToast";
import { nf } from "../../../lib/format";

const PurchaseParty: React.FC = () => {
  const toast = useToast();

  const tableRef = useRef<HTMLDivElement>(null);
  /** After a save, bring the table up so the new record is visible without scrolling. */
  const showTable = () =>
    window.setTimeout(
      () => tableRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      120,
    );

  const [parties, setParties] = useState<Party[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  /** Saved parties of the logged in plant (same MilkPurchaseParties API as the Party combo of Tanker Dispatch). */
  const reload = useCallback(async (quiet = false) => {
    try {
      setParties(await loadMilkPurchaseParties());
    } catch (e) {
      if (!quiet)
        toast.show(
          e instanceof Error ? e.message : "The party list could not be loaded.",
          "error",
        );
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);

  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);

  const errors = useMemo(() => {
    const out: { name?: string; mobile?: string; email?: string } = {};
    const n = name.trim();
    if (!n) out.name = "Enter the party name.";
    else if (
      parties.some((p) => p.name.toLowerCase() === n.toLowerCase())
    )
      out.name = "This party is already added.";
    if (mobile.trim() && !MOBILE_RE.test(mobile.trim()))
      out.mobile = "Enter a valid 10 digit mobile number.";
    if (email.trim() && !EMAIL_RE.test(email.trim()))
      out.email = "Enter a valid email address.";
    return out;
  }, [name, mobile, email, parties]);

  const clear = () => {
    setName("");
    setMobile("");
    setEmail("");
    setAddress("");
    setTouched(false);
  };

  const submit = async () => {
    if (saving) return;
    setTouched(true);
    const first = errors.name ?? errors.mobile ?? errors.email;
    if (first) return toast.show(first, "warn");
    setSaving(true);
    try {
      const { message: msg, party } = await addMilkPurchaseParty({
        name,
        mobile,
        email,
        address,
      });
      setParties((list) =>
        [...list, party].sort((a, b) => a.name.localeCompare(b.name)),
      );
      toast.show(msg, "ok");
      clear();
      showTable();
      void reload(true); // take the real id and the saved row from the server
    } catch (e) {
      toast.show(
        e instanceof Error ? e.message : "The party could not be saved.",
        "error",
      );
    } finally {
      setSaving(false);
    }
  };

  const shown = useMemo(() => {
    const t = search.trim().toLowerCase();
    return t
      ? parties.filter((p) =>
          `${p.name} ${p.mobile} ${p.email} ${p.address}`.toLowerCase().includes(t),
        )
      : parties;
  }, [parties, search]);

  const err = (k: "name" | "mobile" | "email") =>
    touched ? errors[k] : undefined;

  const columns: Column<Party>[] = [
    {
      key: "no",
      header: "#",
      mobile: "hidden",
      cell: (p) => (
        <span className="tnum text-mute">
          {shown.indexOf(p) + 1}
        </span>
      ),
    },
    {
      key: "name",
      header: "Party Name",
      mobile: "title",
      cell: (p) => <span className="font-semibold">{p.name}</span>,
    },
    {
      key: "mobile",
      header: "Mobile No",
      cell: (p) => <span className="tnum">{p.mobile || "—"}</span>,
    },
    { key: "email", header: "Email", cell: (p) => p.email || "—" },
    { key: "address", header: "Address", cell: (p) => p.address || "—" },
  ];

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        title="Milk Purchase Party"
        subtitle="Plants and unions the milk is sold to, with their contact details."
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <StatCard
          index={0}
          tone="brand"
          label="Total Party"
          note="Saved for this plant"
          icon={Users}
          value={parties.length}
          format={(n) => nf(Math.round(n))}
        />
        <StatCard
          index={1}
          tone="ok"
          label="With Mobile"
          note="Mobile number added"
          icon={Phone}
          value={parties.filter((p) => p.mobile).length}
          format={(n) => nf(Math.round(n))}
        />
        <StatCard
          index={2}
          tone="warn"
          label="With Email"
          note="Email address added"
          icon={Mail}
          value={parties.filter((p) => p.email).length}
          format={(n) => nf(Math.round(n))}
        />
      </div>

      <FormCard
        title="Party Info"
        subtitle="Enter the party name, mobile number, email and address, then press Submit."
        onSubmit={submit}
      >
        <TextField
          wrapperClassName="sm:col-span-2 xl:col-span-6"
          label="Party Name"
          icon={<Building2 size={16} />}
          value={name}
          maxLength={80}
          placeholder="e.g. Warana Dudh Sangh"
          error={err("name")}
          onChange={(e) => setName(e.target.value)}
        />
        <TextField
          wrapperClassName="xl:col-span-3"
          label="Mobile No"
          icon={<Phone size={16} />}
          type="tel"
          inputMode="numeric"
          maxLength={10}
          placeholder="10 digit mobile number"
          value={mobile}
          error={err("mobile")}
          onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))}
        />
        <TextField
          wrapperClassName="xl:col-span-3"
          label="Email Address"
          icon={<Mail size={16} />}
          type="email"
          autoComplete="email"
          maxLength={100}
          placeholder="name@example.com"
          value={email}
          error={err("email")}
          onChange={(e) => setEmail(e.target.value)}
        />
        <TextField
          wrapperClassName="sm:col-span-2 xl:col-span-6"
          label="Address"
          icon={<MapPin size={16} />}
          maxLength={150}
          placeholder="Village / city"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
        />
        <div className="flex items-end gap-2 sm:col-span-2 xl:col-span-6">
          <FormSubmit className="flex-1" loading={saving}>
            Submit
          </FormSubmit>
          {(name || mobile || email || address) && (
            <Button
              variant="outline"
              size="lg"
              aria-label="Clear"
              className="h-11 px-3"
              icon={<X size={16} aria-hidden />}
              onClick={clear}
            />
          )}
        </div>
      </FormCard>

      <div ref={tableRef} className="scroll-mt-20">
      <Panel
        title="Parties"
        subtitle={
          loading ? "Loading…" : `${shown.length} of ${parties.length}`
        }
        action={
          <div className="relative w-full min-w-0 sm:w-72">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mute"
              aria-hidden
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search party, mobile or email"
              aria-label="Search parties"
              className="h-11 w-full rounded-xl border border-line bg-panel pl-10 pr-3.5 text-base text-ink outline-none transition placeholder:text-mute/70 focus:border-brand focus:ring-4 focus:ring-brand/15 sm:text-sm"
            />
          </div>
        }
        bodyClassName="px-0 pb-0 pt-3"
      >
        {loading && parties.length === 0 ? (
          <EmptyState title="Loading parties…" text="Please wait a moment." />
        ) : shown.length === 0 ? (
          <EmptyState
            title={parties.length === 0 ? "No party added yet" : "No party found"}
            text={
              parties.length === 0
                ? "Add the first party using the form above."
                : "Nothing matches your search."
            }
          />
        ) : (
          <DataTable
            ariaLabel="Parties"
            columns={columns}
            rows={shown}
            rowKey={(p) => `${p.id}-${p.name}`}
          />
        )}
      </Panel>
      </div>

      <Toast message={toast.message} onClose={toast.close} />
    </div>
  );
};

export default PurchaseParty;
