"use client";

import { MessageCircle, Phone, Trash2 } from "lucide-react";
import React, { useEffect, useState } from "react";
import { Badge, Button } from "@/components/ui/primitives";

interface RsvpItem {
  id: string;
  guestName: string;
  phone: string;
  attendeeCount: number;
  selectedEvents: string[];
  attending: string;
  message: string;
  createdAt: string;
}

export default function RsvpManagementPage() {
  const [responses, setResponses] = useState<RsvpItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/rsvp");
      const data = await res.json();
      if (res.ok) setResponses(data.responses || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/rsvp")
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (active && ok) setResponses(d.responses || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const totalAttendingPax = responses
    .filter((r) => r.attending === "Attending")
    .reduce((s, r) => s + r.attendeeCount, 0);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-luxury text-2xl font-semibold text-[#641E32]">
          Public RSVP Responses
        </h1>
        <p className="text-xs text-[#292020]/70">
          {responses.length} submissions • {totalAttendingPax} confirmed guests
          attending
        </p>
      </div>

      <div className="rounded-2xl bg-white border border-[#D6B879]/35 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F5EDE2] text-[#641E32]">
              <tr>
                <th className="p-3 text-left">Guest Name</th>
                <th className="p-3 text-left">Phone</th>
                <th className="p-3 text-left">Status</th>
                <th className="p-3 text-left">Attendees</th>
                <th className="p-3 text-left">Events</th>
                <th className="p-3 text-left">Message</th>
                <th className="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-zinc-400">
                    Loading RSVPs...
                  </td>
                </tr>
              ) : responses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-zinc-500">
                    No public RSVP submissions yet.
                  </td>
                </tr>
              ) : (
                responses.map((r) => (
                  <tr key={r.id}>
                    <td className="p-3 font-semibold">{r.guestName}</td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <a
                          href={`tel:+91${r.phone}`}
                          className="text-[#641E32] inline-flex items-center gap-1 hover:underline"
                        >
                          <Phone className="w-3 h-3" />
                          {r.phone}
                        </a>
                        <a
                          href={`https://wa.me/91${r.phone}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-emerald-700"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </td>
                    <td className="p-3">
                      <Badge
                        variant={
                          r.attending === "Attending"
                            ? "emerald"
                            : r.attending === "Maybe"
                            ? "amber"
                            : "red"
                        }
                      >
                        {r.attending}
                      </Badge>
                    </td>
                    <td className="p-3 font-medium">{r.attendeeCount}</td>
                    <td className="p-3">
                      {r.selectedEvents.join(", ") || "All"}
                    </td>
                    <td className="p-3 max-w-xs truncate">{r.message}</td>
                    <td className="p-3 text-right">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={async () => {
                          if (!window.confirm("Delete this RSVP response?"))
                            return;
                          await fetch(`/api/rsvp?id=${r.id}`, {
                            method: "DELETE",
                          });
                          load();
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5 text-red-600" />
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
