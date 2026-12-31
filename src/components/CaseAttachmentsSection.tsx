import { useRef, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Download,
  FileText,
  Image as ImageIcon,
  Paperclip,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { ApiError, beneficiariesApi } from '../api/client';
import { useAuth } from '../stores/auth-context';
import { useToast } from '../stores/toast-context';
import {
  ATTACHMENT_CATEGORY_LABELS,
  formatFileSize,
  formatThaiDate,
  type AttachmentCategory,
  type CaseAttachment,
  type CaseStatus,
} from '../types/domain';

interface CaseAttachmentsSectionProps {
  beneficiaryId: string;
  caseStatus: CaseStatus;
  attachments: CaseAttachment[];
}

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_ACCEPT = '.pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp';

export function CaseAttachmentsSection({
  beneficiaryId,
  caseStatus,
  attachments,
}: CaseAttachmentsSectionProps) {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [category, setCategory] = useState<AttachmentCategory>('CONSENT_FORM');
  const [note, setNote] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const canUpload =
    caseStatus !== 'CLOSED' &&
    (user?.role === 'ADMIN' ||
      user?.role === 'CASE_WORKER' ||
      user?.role === 'VOLUNTEER');

  const uploadMutation = useMutation({
    mutationFn: () => {
      if (!selectedFile) {
        throw new Error('กรุณาเลือกไฟล์เอกสาร');
      }
      return beneficiariesApi.uploadAttachment(beneficiaryId, {
        file: selectedFile,
        category,
        note,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['beneficiary', beneficiaryId] });
      setSelectedFile(null);
      setNote('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      toast.success('อัปโหลดเอกสารหลักฐานเข้าสู่แฟ้มเคสเรียบร้อยแล้ว');
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'ไม่สามารถอัปโหลดเอกสารได้ กรุณาตรวจสอบชนิดและขนาดไฟล์ (ไม่เกิน 5 MB)',
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (attachmentId: string) =>
      beneficiariesApi.deleteAttachment(beneficiaryId, attachmentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['beneficiary', beneficiaryId] });
      toast.success('ลบเอกสารออกจากแฟ้มเคสเรียบร้อยแล้ว');
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'ไม่สามารถลบเอกสารได้',
      );
    },
  });

  const handleUploadSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      toast.error('กรุณาเลือกไฟล์ PDF หรือรูปภาพก่อนอัปโหลด');
      return;
    }
    if (selectedFile.size > MAX_BYTES) {
      toast.error('ขนาดไฟล์ต้องไม่เกิน 5 MB');
      return;
    }
    uploadMutation.mutate();
  };

  const handleDownload = async (item: CaseAttachment) => {
    setDownloadingId(item.id);
    try {
      await beneficiariesApi.downloadAttachment(
        beneficiaryId,
        item.id,
        item.originalName,
      );
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'ไม่สามารถดาวน์โหลดเอกสารได้',
      );
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Paperclip className="h-5 w-5 text-teal-600" />
          <div>
            <h2 className="text-base font-bold text-slate-900">
              เอกสารและหลักฐานประกอบเคส ({attachments.length} ไฟล์)
            </h2>
            <p className="text-xs text-slate-500">
              ใบยินยอมผู้ปกครอง ภาพถ่ายเยี่ยมบ้าน หรือเอกสารโรงเรียน/รพ. (รองรับ PDF, JPG, PNG, WebP สูงสุด 5 MB)
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800">
          <ShieldCheck className="h-3.5 w-3.5" />
          PDPA Access Controlled
        </span>
      </div>

      {canUpload && (
        <form
          onSubmit={handleUploadSubmit}
          className="no-print mb-5 grid items-end gap-2.5 rounded-2xl border border-teal-200/70 bg-teal-50/40 p-4 sm:grid-cols-12"
        >
          <label className="space-y-1 sm:col-span-3">
            <span className="block text-[11px] font-semibold text-slate-700">
              ประเภทเอกสาร
            </span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as AttachmentCategory)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              {(Object.keys(ATTACHMENT_CATEGORY_LABELS) as AttachmentCategory[]).map(
                (cat) => (
                  <option key={cat} value={cat}>
                    {ATTACHMENT_CATEGORY_LABELS[cat]}
                  </option>
                ),
              )}
            </select>
          </label>

          <label className="space-y-1 sm:col-span-4">
            <span className="block text-[11px] font-semibold text-slate-700">
              เลือกไฟล์ (PDF / รูปภาพ ≤ 5 MB) *
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept={ALLOWED_ACCEPT}
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-teal-600 file:px-2.5 file:py-1 file:text-[11px] file:font-semibold file:text-white hover:file:bg-teal-700"
            />
          </label>

          <label className="space-y-1 sm:col-span-3">
            <span className="block text-[11px] font-semibold text-slate-700">
              หมายเหตุประกอบ (ถ้ามี)
            </span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="เช่น ใบยินยอมลงนามแล้ว"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            />
          </label>

          <button
            type="submit"
            disabled={!selectedFile || uploadMutation.isPending}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50 sm:col-span-2"
          >
            <Upload className="h-3.5 w-3.5" />
            {uploadMutation.isPending ? 'กำลังอัปโหลด...' : 'อัปโหลดไฟล์'}
          </button>
        </form>
      )}

      {attachments.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center text-xs text-slate-500">
          ยังไม่มีเอกสารหรือภาพถ่ายประกอบเคสนี้
        </div>
      ) : (
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80">
          {attachments.map((item) => {
            const isPdf = item.mimeType === 'application/pdf';
            const canDelete =
              caseStatus !== 'CLOSED' &&
              (user?.role === 'ADMIN' ||
                user?.role === 'CASE_WORKER' ||
                item.uploadedById === user?.id);

            return (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      isPdf
                        ? 'bg-rose-50 text-rose-600'
                        : 'bg-sky-50 text-sky-600'
                    }`}
                  >
                    {isPdf ? (
                      <FileText className="h-4.5 w-4.5" />
                    ) : (
                      <ImageIcon className="h-4.5 w-4.5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate font-semibold text-slate-900">
                        {item.originalName}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                        {ATTACHMENT_CATEGORY_LABELS[item.category]}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {formatFileSize(item.sizeBytes)}
                      </span>
                    </div>
                    {item.note && (
                      <p className="mt-0.5 text-slate-600">{item.note}</p>
                    )}
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      อัปโหลดโดย {item.uploadedBy?.fullName ?? 'เจ้าหน้าที่'} •{' '}
                      {formatThaiDate(item.createdAt)}
                    </p>
                  </div>
                </div>

                <div className="no-print flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={downloadingId === item.id}
                    onClick={() => void handleDownload(item)}
                    className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {downloadingId === item.id ? 'กำลังโหลด...' : 'ดาวน์โหลด'}
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      disabled={deleteMutation.isPending}
                      onClick={() => {
                        if (window.confirm(`ต้องการลบไฟล์ "${item.originalName}" ใช่หรือไม่?`)) {
                          deleteMutation.mutate(item.id);
                        }
                      }}
                      aria-label={`ลบไฟล์ ${item.originalName}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      ลบ
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
