"use client";

import { EDITORIAL_STATUSES, RUBRIC_TYPES } from "./constants";

export default function PublicationAnalytics({ items = [], members = [] }) {
  const totalCount = items.length;
  const countByStatus = (st) => items.filter((i) => i.status === st).length;

  const ideaCount = countByStatus("Idea");
  const inProgressCount = items.filter((i) =>
    ["Assigned", "Drafting", "Under Review"].includes(i.status)
  ).length;
  const revisionCount = countByStatus("Revision");
  const approvedCount = countByStatus("Approved");
  const publishedCount = countByStatus("Published");

  // Ketepatan deadline: dari item yang sudah memiliki deadline dan sudah selesai/terbit atau lewat jatuh tempo
  const withDeadline = items.filter((i) => Boolean(i.deadline));
  const todayStr = new Date().toISOString().slice(0, 10);
  const completedOrOnTime = withDeadline.filter((i) => {
    if (["Approved", "Published"].includes(i.status)) {
      if (!i.published_at) return true;
      return i.published_at.slice(0, 10) <= i.deadline;
    }
    if (["Idea", "Assigned", "Drafting", "Under Review", "Revision"].includes(i.status)) {
      return i.deadline >= todayStr;
    }
    return true;
  });
  const onTimeRate =
    withDeadline.length > 0
      ? Math.round((completedOrOnTime.length / withDeadline.length) * 100)
      : null;

  // Produktivitas per anggota (berdasarkan assignee_id)
  const memberMap = new Map(members.map((m) => [m.user_id, m.display_name]));
  const productivityRows = Array.from(memberMap.entries()).map(([uid, name]) => {
    const assignedItems = items.filter((i) => i.assignee_id === uid);
    const doneItems = assignedItems.filter((i) =>
      ["Approved", "Published"].includes(i.status)
    );
    return {
      uid,
      name,
      total: assignedItems.length,
      done: doneItems.length,
    };
  });

  // Distribusi jenis tulisan
  const rubricCounts = RUBRIC_TYPES.map((r) => ({
    rubric: r,
    count: items.filter((i) => i.rubric_type === r).length,
  })).filter((row) => row.count > 0);

  return (
    <div className="pub-analytics-wrap">
      <div className="admin-stat-grid">
        <div className="admin-stat-card">
          <div className="admin-stat-value">{ideaCount}</div>
          <div className="admin-stat-label">Ide Tulisan</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-value">{inProgressCount}</div>
          <div className="admin-stat-label">Dalam Pengerjaan</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-value">{revisionCount}</div>
          <div className="admin-stat-label">Naskah Direvisi</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-value">{approvedCount}</div>
          <div className="admin-stat-label">Naskah Disetujui</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-value">{publishedCount}</div>
          <div className="admin-stat-label">Artikel Diterbitkan</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-value">
            {onTimeRate === null ? "—" : `${onTimeRate}%`}
          </div>
          <div className="admin-stat-label">Ketepatan Deadline</div>
        </div>
      </div>

      <div className="pub-two-col">
        <div className="admin-section-block">
          <h2>Produktivitas per Anggota</h2>
          {productivityRows.length === 0 ? (
            <p className="admin-empty-note">
              Belum ada anggota divisi terdaftar atau naskah yang ditugaskan.
            </p>
          ) : (
            <div className="pub-metric-list">
              {productivityRows.map((row) => (
                <div className="pub-metric-row" key={row.uid}>
                  <div>
                    <strong>{row.name}</strong>
                    <span className="pub-muted-inline">
                      {" "}
                      ({row.done} selesai / {row.total} naskah)
                    </span>
                  </div>
                  <span className="pub-mono-pill">{row.total} tugas</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="admin-section-block">
          <h2>Distribusi Jenis Tulisan ({totalCount} Total)</h2>
          {rubricCounts.length === 0 ? (
            <p className="admin-empty-note">Belum ada data naskah pada rubrik mana pun.</p>
          ) : (
            <div className="pub-metric-list">
              {rubricCounts.map((r) => (
                <div className="pub-metric-row" key={r.rubric}>
                  <span>{r.rubric}</span>
                  <span className="pub-mono-pill">{r.count} naskah</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="admin-section-block" style={{ marginTop: 20 }}>
        <h2>Ringkasan Alur Status</h2>
        <div className="pub-status-strip">
          {EDITORIAL_STATUSES.map((st) => (
            <div className="pub-status-chip-box" key={st}>
              <span className="pub-status-chip-name">{st}</span>
              <strong className="pub-status-chip-val">{countByStatus(st)}</strong>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
