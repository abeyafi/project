"use client";

import { useMemo, useState } from "react";
import { EDITORIAL_STATUSES, statusBadgeClass } from "./constants";

export default function EditorialCalendar({ items = [], members = [], onSelectItem }) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth()); // 0..11
  const [assigneeFilter, setAssigneeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (assigneeFilter !== "all" && item.assignee_id !== assigneeFilter) return false;
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      return true;
    });
  }, [items, assigneeFilter, statusFilter]);

  const monthLabel = new Date(year, month, 1).toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
  });

  const firstDay = new Date(year, month, 1).getDay(); // 0=Sun
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const itemsByDay = useMemo(() => {
    const map = new Map();
    for (const item of filteredItems) {
      const targetDateStr = item.scheduled_publish_at
        ? item.scheduled_publish_at.slice(0, 10)
        : item.deadline;
      if (!targetDateStr) continue;
      const [yStr, mStr, dStr] = targetDateStr.split("-");
      if (Number(yStr) === year && Number(mStr) === month + 1) {
        const dayNum = Number(dStr);
        const list = map.get(dayNum) || [];
        list.push(item);
        map.set(dayNum, list);
      }
    }
    return map;
  }, [filteredItems, year, month]);

  const monthDeadlines = useMemo(() => {
    const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
    return filteredItems
      .filter((i) => i.deadline && i.deadline.startsWith(prefix))
      .sort((a, b) => a.deadline.localeCompare(b.deadline));
  }, [filteredItems, year, month]);

  const upcomingPublishSchedule = useMemo(() => {
    return filteredItems
      .filter((i) => i.scheduled_publish_at || i.status === "Published")
      .slice(0, 10);
  }, [filteredItems]);

  const memberNameMap = new Map(members.map((m) => [m.user_id, m.display_name]));

  // Pengingat tenggat (dalam 3 hari ke depan atau sudah lewat jatuh tempo namun belum selesai)
  const reminders = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const limit = new Date(start);
    limit.setDate(limit.getDate() + 3);
    return items.filter((i) => {
      if (!i.deadline) return false;
      if (["Published", "Archived"].includes(i.status)) return false;
      const d = new Date(`${i.deadline}T00:00:00`);
      return d <= limit;
    });
  }, [items]);

  function prevMonth() {
    if (month === 0) {
      setYear((y) => y - 1);
      setMonth(11);
    } else {
      setMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (month === 11) {
      setYear((y) => y + 1);
      setMonth(0);
    } else {
      setMonth((m) => m + 1);
    }
  }

  const cells = [];
  for (let i = 0; i < firstDay; i++) {
    cells.push({ type: "empty", key: `e-${i}` });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ type: "day", day: d, key: `d-${d}`, events: itemsByDay.get(d) || [] });
  }

  return (
    <div className="pub-calendar-wrap">
      {reminders.length > 0 && (
        <div className="pub-reminder-banner" role="status">
          <strong>Pengingat Tenggat ({reminders.length} naskah):</strong>{" "}
          {reminders
            .slice(0, 4)
            .map((r) => `${r.title} (${r.deadline})`)
            .join(" · ")}
        </div>
      )}

      <div className="pub-filter-bar">
        <div className="pub-cal-nav">
          <button type="button" className="btn-outline" onClick={prevMonth}>
            &larr; Bulan Lalu
          </button>
          <strong className="pub-cal-month-title">{monthLabel}</strong>
          <button type="button" className="btn-outline" onClick={nextMonth}>
            Bulan Depan &rarr;
          </button>
        </div>

        <div className="pub-filter-controls">
          <label className="pub-inline-filter">
            <span>Penanggung Jawab</span>
            <select
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
            >
              <option value="all">Semua Anggota</option>
              {members.map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {m.display_name}
                </option>
              ))}
            </select>
          </label>

          <label className="pub-inline-filter">
            <span>Status</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">Semua Status</option>
              {EDITORIAL_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="admin-section-block">
        <div className="pub-cal-weekdays">
          {["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"].map((w) => (
            <div key={w} className="pub-cal-weekday">
              {w}
            </div>
          ))}
        </div>
        <div className="pub-cal-grid">
          {cells.map((cell) => {
            if (cell.type === "empty") {
              return <div key={cell.key} className="pub-cal-cell is-empty" />;
            }
            return (
              <div key={cell.key} className="pub-cal-cell">
                <div className="pub-cal-day-num">{cell.day}</div>
                <div className="pub-cal-events">
                  {cell.events.map((ev) => (
                    <button
                      type="button"
                      key={ev.id}
                      className="pub-cal-event-btn"
                      onClick={() => onSelectItem && onSelectItem(ev)}
                      title={`${ev.title} (${ev.status})`}
                    >
                      <span className={`status-badge ${statusBadgeClass(ev.status)}`}>
                        {ev.status}
                      </span>
                      <span className="pub-cal-event-title">{ev.title}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="pub-two-col" style={{ marginTop: 20 }}>
        <div className="admin-section-block">
          <h2>Daftar Deadline ({monthLabel})</h2>
          {monthDeadlines.length === 0 ? (
            <p className="admin-empty-note">Tidak ada deadline pada bulan dan filter ini.</p>
          ) : (
            <ul className="pub-simple-list">
              {monthDeadlines.map((it) => (
                <li key={it.id} className="pub-list-item">
                  <div>
                    <strong>{it.title}</strong>
                    <div className="pub-muted-sub">
                      Tenggat: {it.deadline} · PJ:{" "}
                      {memberNameMap.get(it.assignee_id) || "Belum ditugaskan"}
                    </div>
                  </div>
                  <span className={`status-badge ${statusBadgeClass(it.status)}`}>
                    {it.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="admin-section-block">
          <h2>Jadwal &amp; Riwayat Publikasi</h2>
          {upcomingPublishSchedule.length === 0 ? (
            <p className="admin-empty-note">Belum ada jadwal atau artikel terbit.</p>
          ) : (
            <ul className="pub-simple-list">
              {upcomingPublishSchedule.map((it) => (
                <li key={it.id} className="pub-list-item">
                  <div>
                    <strong>{it.title}</strong>
                    <div className="pub-muted-sub">
                      {it.scheduled_publish_at
                        ? `Jadwal: ${new Date(it.scheduled_publish_at).toLocaleString("id-ID")}`
                        : it.published_at
                        ? `Terbit: ${new Date(it.published_at).toLocaleDateString("id-ID")}`
                        : "Terjadwal"}
                    </div>
                  </div>
                  <span className={`status-badge ${statusBadgeClass(it.status)}`}>
                    {it.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
