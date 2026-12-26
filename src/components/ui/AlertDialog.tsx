import { useInterfaceTranslation } from '@/app/i18n'
import { createPortal } from 'react-dom'
import { AlertTriangle } from 'lucide-react'
import { ModalDialog } from './ModalDialog'

interface AlertDialogProps {
    title: string
    message: string
    onCancel: () => void
    onConfirm: () => void
}

export function AlertDialog({ title, message, onCancel, onConfirm }: AlertDialogProps) {
    const { t } = useInterfaceTranslation()
    return createPortal(
        <ModalDialog
            dialogWidth="min(480px, 100%)"
            eyebrow={t("common.warning")}
            icon={<AlertTriangle size={20} />}
            onClose={onCancel}
            title={title}
            titleId="shared-alert-title"
        >
            <p className="text-sm leading-6 text-cream">{message}</p>
            <div className="mt-6 flex flex-wrap justify-end gap-2">
                <button type="button" className="primary-button" onClick={onConfirm}>{t("common.continue")}</button>
                <button type="button" className="primary-button [--button-border:#626874] [--button-top:#3c424c] [--button-bottom:#282d35] [--button-shadow:20_24_30]" onClick={onCancel}>{t("common.cancel")}</button>
            </div>
        </ModalDialog>,
        document.body,
    )
}
