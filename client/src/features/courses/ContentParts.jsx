import React, { useState, useRef } from "react";
import { X, FileText, StickyNote, Download, Paperclip, Eye } from "lucide-react";
import { downloadFile } from "../../api/client";
import { api } from "../../api";
import { GhostButton, IconButton, Modal, Pill, PrimaryButton } from "../../components/ui";
import { C, RADIUS, SP, inputStyle, labelStyle } from "../../theme/tokens";

/* Add note and add file are merged: one flow, an optional attachment. */
export function AddContentModal({ onClose, onAdd }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [file, setFile] = useState(null);
  const attachment = file?.name || "";
  const fileRef = useRef(null);

  const submit = () => {
    if (!title.trim()) return;
    onAdd({ title: title.trim(), body: body.trim(), file, published: false });
    onClose();
  };

  return (
    <Modal title="Add content" onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: SP.md }}>
        <div>
          <label style={labelStyle}>Title</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Week 3 lecture notes" style={{ ...inputStyle, width: "100%" }} />
        </div>
        <div>
          <label style={labelStyle}>Description (optional)</label>
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} placeholder="Add any notes for students…" style={{ ...inputStyle, width: "100%", resize: "vertical" }} />
        </div>
        <div>
          <label style={labelStyle}>Attachment (optional)</label>
          <input ref={fileRef} type="file" style={{ display: "none" }} onChange={(e) => setFile(e.target.files?.[0] || null)} />
          <div style={{ display: "flex", alignItems: "center", gap: SP.sm }}>
            <GhostButton onClick={() => fileRef.current?.click()}><Paperclip size={12} /> {attachment || "Attach a file"}</GhostButton>
            {attachment && <button onClick={() => setFile(null)} style={{ border: "none", background: "transparent", color: C.mute, cursor: "pointer", display: "flex" }}><X size={13} /></button>}
          </div>
        </div>
        <PrimaryButton onClick={submit} disabled={!title.trim()}>Add content</PrimaryButton>
      </div>
    </Modal>
  );
}

export function ViewContentModal({ content, onClose }) {
  const Icon = content.attachment ? FileText : StickyNote;
  return (
    <Modal title="Content" onClose={onClose}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 10, marginBottom: SP.md }}>
        <div style={{ width: 32, height: 32, borderRadius: RADIUS.sm + 1, background: C.purpleTint, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <Icon size={15} color={C.purpleText} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ margin: 0, fontSize: 14.5, fontWeight: 600, color: C.ink }}>{content.title}</p>
          <Pill bg={content.published ? C.greenTint : C.greyTint} text={content.published ? C.green : C.greyText}>{content.published ? "Published" : "Not published"}</Pill>
        </div>
      </div>
      {content.body ? (
        <p style={{ fontSize: 12.5, color: C.body, lineHeight: 1.6, margin: `0 0 ${SP.md}px` }}>{content.body}</p>
      ) : (
        <p style={{ fontSize: 12.5, color: C.mute, fontStyle: "italic", margin: `0 0 ${SP.md}px` }}>No description was added for this item.</p>
      )}
      {content.attachment && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px", borderRadius: RADIUS.sm + 1, border: `0.5px solid ${C.border}` }}>
          <Paperclip size={13} color={C.purpleText} />
          <span style={{ fontSize: 12, color: C.purpleText, fontWeight: 600, flex: 1 }}>{content.attachment}</span>
          {content.hasFile && <GhostButton onClick={() => downloadFile(api.courses.contentFilePath(content.id), content.attachment)} style={{ height: 26, fontSize: 11 }}><Download size={11} /> Download</GhostButton>}
        </div>
      )}
    </Modal>
  );
}

export function ContentRow({ c, action, selectable, checked, onToggleSelect, onView }) {
  const Icon = c.attachment ? FileText : StickyNote;
  const iconColor = c.published ? C.green : C.mute;
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "10px 12px", border: `0.5px solid ${C.border}`, borderRadius: RADIUS.sm + 1 }}>
      {selectable && <input type="checkbox" checked={checked} onChange={onToggleSelect} style={{ marginTop: 3, flexShrink: 0 }} />}
      <Icon size={14} color={iconColor} style={{ marginTop: 2, flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 0, cursor: onView ? "pointer" : "default" }} onClick={onView}>
        <p style={{ margin: 0, fontSize: 12.5, fontWeight: 600, color: C.ink }}>{c.title}</p>
        {c.body && <p style={{ margin: "3px 0 0", fontSize: 11.5, color: C.mute }}>{c.body}</p>}
        {c.attachment && <p style={{ margin: "5px 0 0", fontSize: 11, color: C.purpleText, display: "flex", alignItems: "center", gap: 4 }}><Paperclip size={10} /> {c.attachment}</p>}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
        {onView && <IconButton icon={Eye} title="View" onClick={onView} />}
        {action}
      </div>
    </div>
  );
}
