import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { WechatAccessTokenService } from '../../common/wechat/wechat-access-token.service';

/** Legacy errcode returned by msg/img_sec_check when content is illegal/risky. */
const RISKY_ERRCODE = 87014;

const TEXT_REJECT_MESSAGE = '内容包含违规信息，请修改后重试';
const IMAGE_REJECT_MESSAGE = '图片包含违规内容，请更换后重试';

/**
 * Synchronous img_sec_check only accepts images up to ~1MB. Larger images make
 * WeChat return an error rather than a verdict, which the fail-open policy would
 * then silently swallow. We short-circuit such images with an explicit warning
 * so the gap is observable; screening larger media is a tracked follow-up
 * (mediaCheckAsync). See docs/AGENTS.md.
 */
const IMG_SYNC_MAX_BYTES = 1024 * 1024;

type TextParts = string | null | undefined | Array<string | null | undefined>;

interface SecCheckResult {
  errcode?: number;
  errmsg?: string;
  result?: { suggest?: 'risky' | 'pass' | 'review'; label?: number };
}

/**
 * WeChat content-security (内容安全) gateway for all user-generated content.
 *
 * Policy:
 * - Disabled (no-op) when WECHAT_APPID/WECHAT_SECRET are unset — keeps local
 *   dev, H5 and tests working without WeChat credentials.
 * - Fail-closed on an explicit "risky" verdict (reject the write).
 * - Fail-open on infrastructure errors (network/API/token failures are logged,
 *   the write is allowed) so a WeChat outage never takes the app down.
 */
@Injectable()
export class ContentSecurityService {
  private readonly logger = new Logger(ContentSecurityService.name);

  constructor(
    private readonly accessToken: WechatAccessTokenService,
    private readonly prisma: PrismaService,
  ) {}

  private get enabled(): boolean {
    return this.accessToken.enabled;
  }

  /**
   * Reject the write when any of the supplied text parts is flagged as risky.
   * Parts are trimmed, dropped when empty, and checked together as one payload.
   */
  async assertTextSafe(content: TextParts, userId?: number): Promise<void> {
    if (!this.enabled) return;
    const parts = Array.isArray(content) ? content : [content];
    const text = parts
      .map((s) => s?.trim())
      .filter((s): s is string => !!s)
      .join('\n');
    if (!text) return;

    let res: SecCheckResult;
    try {
      const openid = await this.resolveOpenid(userId);
      const token = await this.accessToken.getAccessToken();
      res = await this.post(
        `https://api.weixin.qq.com/wxa/msg_sec_check?access_token=${token}`,
        { version: 2, scene: 1, content: text, ...(openid ? { openid } : {}) },
      );
    } catch (error) {
      this.logger.warn(`msg_sec_check failed, allowing: ${String(error)}`);
      return;
    }
    if (this.isRisky(res)) {
      throw new BadRequestException(TEXT_REJECT_MESSAGE);
    }
  }

  /** Reject the upload when WeChat flags the image as risky. */
  async assertImageSafe(
    buffer: Buffer,
    mimeType: string,
    userId?: number,
  ): Promise<void> {
    if (!this.enabled || !buffer?.length) return;

    if (buffer.length > IMG_SYNC_MAX_BYTES) {
      this.logger.warn(
        `image (${buffer.length} bytes) exceeds img_sec_check sync limit, ` +
          `skipping moderation (allowed)`,
      );
      return;
    }

    let res: SecCheckResult;
    try {
      const openid = await this.resolveOpenid(userId);
      const token = await this.accessToken.getAccessToken();
      const form = new FormData();
      form.append(
        'media',
        new Blob([new Uint8Array(buffer)], { type: mimeType }),
        'image',
      );
      const url =
        `https://api.weixin.qq.com/wxa/img_sec_check?access_token=${token}` +
        (openid ? `&openid=${openid}` : '');
      const response = await fetch(url, { method: 'POST', body: form });
      res = (await response.json()) as SecCheckResult;
    } catch (error) {
      this.logger.warn(`img_sec_check failed, allowing: ${String(error)}`);
      return;
    }
    if (this.isRisky(res)) {
      throw new BadRequestException(IMAGE_REJECT_MESSAGE);
    }
  }

  private isRisky(res: SecCheckResult): boolean {
    return res.errcode === RISKY_ERRCODE || res.result?.suggest === 'risky';
  }

  /** msg_sec_check v2 requires the submitting user's openid. */
  private async resolveOpenid(userId?: number): Promise<string | null> {
    if (!userId) return null;
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { openid: true },
    });
    return user?.openid ?? null;
  }

  private async post(url: string, body: unknown): Promise<SecCheckResult> {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return (await response.json()) as SecCheckResult;
  }
}
