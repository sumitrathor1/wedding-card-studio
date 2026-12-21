"use client";

import { BedDouble, Car, Plus, Trash2 } from "lucide-react";
import React, { useEffect, useState } from "react";
import { Badge, Button, Input } from "@/components/ui/primitives";

interface Vehicle {
  id: string;
  vehicleType: string;
  vehicleNumber: string;
  driverName: string;
  driverContact: string;
  route: string;
  pickupTime: string;
  assignedGuests: string;
}

interface Room {
  id: string;
  hotelName: string;
  roomNumber: string;
  guestName: string;
  checkIn: string;
  checkOut: string;
  roomCharges: number;
  paymentStatus: string;
}

export default function TravelPage() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [vForm, setVForm] = useState({
    vehicleType: "Car",
    vehicleNumber: "",
    driverName: "",
    driverContact: "",
    route: "",
    pickupTime: "",
    assignedGuests: "",
  });
  const [rForm, setRForm] = useState({
    hotelName: "",
    roomNumber: "",
    guestName: "",
    checkIn: "",
    checkOut: "",
    roomCharges: 0,
    paymentStatus: "Pending",
  });

  const load = async () => {
    const res = await fetch("/api/travel");
    const data = await res.json();
    if (res.ok) {
      setVehicles(data.vehicles || []);
      setRooms(data.accommodations || []);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/travel")
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (!active || !ok) return;
        setVehicles(d.vehicles || []);
        setRooms(d.accommodations || []);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-luxury text-2xl font-semibold text-[#641E32]">
          Travel &amp; Guest Accommodation
        </h1>
        <p className="text-xs text-[#292020]/70">
          Assign vehicles, drivers, and hotel rooms to visiting guests
        </p>
      </div>

      {/* Vehicles */}
      <section className="rounded-2xl bg-white border border-[#D6B879]/35 p-5 space-y-4">
        <h2 className="text-sm font-semibold text-[#641E32] flex items-center gap-2">
          <Car className="w-4 h-4" />
          Transportation &amp; Vehicles
        </h2>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await fetch("/api/travel", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ...vForm, kind: "vehicle" }),
            });
            setVForm({
              vehicleType: "Car",
              vehicleNumber: "",
              driverName: "",
              driverContact: "",
              route: "",
              pickupTime: "",
              assignedGuests: "",
            });
            load();
          }}
          className="grid grid-cols-1 sm:grid-cols-4 gap-2.5"
        >
          <select
            value={vForm.vehicleType}
            onChange={(e) =>
              setVForm({ ...vForm, vehicleType: e.target.value })
            }
            className="h-9 rounded-lg border border-zinc-200 px-2.5 text-sm bg-white"
          >
            <option>Car</option>
            <option>Bus</option>
            <option>Tempo Traveller</option>
          </select>
          <Input
            placeholder="Vehicle Number"
            value={vForm.vehicleNumber}
            onChange={(e) =>
              setVForm({ ...vForm, vehicleNumber: e.target.value })
            }
          />
          <Input
            placeholder="Driver Name"
            value={vForm.driverName}
            onChange={(e) => setVForm({ ...vForm, driverName: e.target.value })}
          />
          <Input
            placeholder="Driver Contact"
            value={vForm.driverContact}
            onChange={(e) =>
              setVForm({ ...vForm, driverContact: e.target.value })
            }
          />
          <Input
            placeholder="Pickup / Drop Route"
            value={vForm.route}
            onChange={(e) => setVForm({ ...vForm, route: e.target.value })}
          />
          <Input
            placeholder="Pickup Time"
            value={vForm.pickupTime}
            onChange={(e) => setVForm({ ...vForm, pickupTime: e.target.value })}
          />
          <Input
            placeholder="Assigned Guests"
            value={vForm.assignedGuests}
            onChange={(e) =>
              setVForm({ ...vForm, assignedGuests: e.target.value })
            }
          />
          <Button type="submit" variant="primary">
            <Plus className="w-3.5 h-3.5" />
            Add Vehicle
          </Button>
        </form>

        <div className="space-y-2">
          {vehicles.map((v) => (
            <div
              key={v.id}
              className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#FFF9F0] border border-[#D6B879]/25 text-xs"
            >
              <div>
                <Badge variant="rose">{v.vehicleType}</Badge>{" "}
                <strong className="ml-1">{v.vehicleNumber || "TBD"}</strong> •
                Driver: {v.driverName} ({v.driverContact}) • Route: {v.route} •
                Guests: {v.assignedGuests}
              </div>
              <Button
                size="icon"
                variant="ghost"
                onClick={async () => {
                  await fetch(`/api/travel?kind=vehicle&id=${v.id}`, {
                    method: "DELETE",
                  });
                  load();
                }}
              >
                <Trash2 className="w-3.5 h-3.5 text-red-600" />
              </Button>
            </div>
          ))}
        </div>
      </section>

      {/* Accommodations */}
      <section className="rounded-2xl bg-white border border-[#D6B879]/35 p-5 space-y-4">
        <h2 className="text-sm font-semibold text-[#641E32] flex items-center gap-2">
          <BedDouble className="w-4 h-4" />
          Hotel &amp; Guest Room Allocations
        </h2>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await fetch("/api/travel", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ...rForm, kind: "accommodation" }),
            });
            setRForm({
              hotelName: "",
              roomNumber: "",
              guestName: "",
              checkIn: "",
              checkOut: "",
              roomCharges: 0,
              paymentStatus: "Pending",
            });
            load();
          }}
          className="grid grid-cols-1 sm:grid-cols-4 gap-2.5"
        >
          <Input
            required
            placeholder="Hotel Name *"
            value={rForm.hotelName}
            onChange={(e) => setRForm({ ...rForm, hotelName: e.target.value })}
          />
          <Input
            placeholder="Room Number"
            value={rForm.roomNumber}
            onChange={(e) => setRForm({ ...rForm, roomNumber: e.target.value })}
          />
          <Input
            placeholder="Guest Name"
            value={rForm.guestName}
            onChange={(e) => setRForm({ ...rForm, guestName: e.target.value })}
          />
          <Input
            type="number"
            placeholder="Room Charges (₹)"
            value={rForm.roomCharges || ""}
            onChange={(e) =>
              setRForm({ ...rForm, roomCharges: Number(e.target.value) || 0 })
            }
          />
          <Input
            type="date"
            value={rForm.checkIn}
            onChange={(e) => setRForm({ ...rForm, checkIn: e.target.value })}
          />
          <Input
            type="date"
            value={rForm.checkOut}
            onChange={(e) => setRForm({ ...rForm, checkOut: e.target.value })}
          />
          <select
            value={rForm.paymentStatus}
            onChange={(e) =>
              setRForm({ ...rForm, paymentStatus: e.target.value })
            }
            className="h-9 rounded-lg border border-zinc-200 px-2.5 text-sm bg-white"
          >
            <option>Pending</option>
            <option>Partial</option>
            <option>Paid</option>
          </select>
          <Button type="submit" variant="primary">
            <Plus className="w-3.5 h-3.5" />
            Add Room
          </Button>
        </form>

        <div className="space-y-2">
          {rooms.map((r) => (
            <div
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#FFF9F0] border border-[#D6B879]/25 text-xs"
            >
              <div>
                <strong>{r.hotelName}</strong> (Room {r.roomNumber || "TBD"}) •{" "}
                {r.guestName} • ₹{r.roomCharges.toLocaleString("en-IN")}{" "}
                <Badge
                  variant={r.paymentStatus === "Paid" ? "emerald" : "amber"}
                >
                  {r.paymentStatus}
                </Badge>
              </div>
              <Button
                size="icon"
                variant="ghost"
                onClick={async () => {
                  await fetch(`/api/travel?kind=accommodation&id=${r.id}`, {
                    method: "DELETE",
                  });
                  load();
                }}
              >
                <Trash2 className="w-3.5 h-3.5 text-red-600" />
              </Button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
