import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi } from 'vitest'
import { PortraitModal } from './PortraitModal'
import { MerchantPortrait } from './MerchantPortrait'
import { readPortrait } from '../api/photo'

vi.mock('../api/photo', () => ({ readPortrait: vi.fn() }))

describe('merchant portraits', () => {
    it('requires a loaded HTTP image and saves its external URL unchanged', async () => {
        const user = userEvent.setup()
        const save = vi.fn()
        render(<PortraitModal hasPortrait={false} onSave={save} onClose={vi.fn()} />)
        await user.click(screen.getByRole('radio', { name: 'URL' }))
        const url = screen.getByRole('textbox', { name: 'Image URL' })
        await user.type(url, 'javascript:bad')
        expect(screen.getByRole('alert')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
        await user.clear(url)
        await user.type(url, 'https://example.com/portrait.webp')
        fireEvent.error(screen.getByRole('img'))
        expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
        fireEvent.load(screen.getByRole('img'))
        await user.click(screen.getByRole('button', { name: 'Save' }))
        expect(save).toHaveBeenCalledWith('https://example.com/portrait.webp')
    })

    it('handles file errors and ignores a file result after changing source', async () => {
        const user = userEvent.setup()
        vi.mocked(readPortrait).mockRejectedValueOnce(new Error('portrait'))
        render(<PortraitModal hasPortrait={false} onSave={vi.fn()} onClose={vi.fn()} />)
        const input = screen.getByLabelText('Image file', { selector: 'input[type="file"]' })
        await user.upload(input, new File(['bad'], 'bad.png', { type: 'image/png' }))
        expect(await screen.findByRole('alert')).toHaveTextContent('Use PNG')
        let finish!: (value: string) => void
        vi.mocked(readPortrait).mockImplementationOnce(() => new Promise((resolve) => { finish = resolve }))
        await user.upload(input, new File(['ok'], 'ok.webp', { type: 'image/webp' }))
        await user.click(screen.getByRole('radio', { name: 'URL' }))
        finish('data:image/webp;base64,AAA')
        await waitFor(() => expect(screen.queryByRole('img')).not.toBeInTheDocument())
        expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    })

    it('saves processed files and shows a placeholder for failed external portraits', async () => {
        const user = userEvent.setup()
        const save = vi.fn()
        vi.mocked(readPortrait).mockResolvedValueOnce('data:image/webp;base64,AAA')
        const view = render(<PortraitModal hasPortrait={false} onSave={save} onClose={vi.fn()} />)
        await user.upload(screen.getByLabelText('Image file', { selector: 'input[type="file"]' }), new File(['ok'], 'ok.png', { type: 'image/png' }))
        fireEvent.load(await screen.findByRole('img'))
        await user.click(screen.getByRole('button', { name: 'Save' }))
        expect(save).toHaveBeenCalledWith('data:image/webp;base64,AAA')
        view.unmount()
        const portrait = render(<MerchantPortrait photo="https://example.com/a.png" alt="Portrait" className="h-28 w-28" />)
        fireEvent.error(screen.getByRole('img'))
        expect(screen.queryByRole('img')).not.toBeInTheDocument()
        portrait.rerender(<MerchantPortrait photo="https://example.com/b.png" alt="Portrait" className="h-28 w-28" />)
        expect(screen.getByRole('img')).toHaveAttribute('src', 'https://example.com/b.png')
    })
})
