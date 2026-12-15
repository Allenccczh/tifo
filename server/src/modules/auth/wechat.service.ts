import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { WechatAccessTokenService } from '../../common/wechat/wechat-access-token.service';
import * as crypto from 'crypto';

interface Code2SessionResult {
  openid: string;
  session_key: string;
  unionid?: string;
}

interface PhoneNumberResult {
  errcode?: number;
  errmsg?: string;
  phone_info?: {
    phoneNumber?: string;
    purePhoneNumber?: string;
  };
}

@Injectable()
export class WechatService {
  private readonly appId: string;
  private readonly appSecret: string;

  constructor(
    private configService: ConfigService,
    private accessToken: WechatAccessTokenService,
  ) {
    this.appId = this.configService.get<string>('WECHAT_APPID', '');
    this.appSecret = this.configService.get<string>('WECHAT_SECRET', '');
  }

  async code2session(code: string): Promise<Code2SessionResult> {
    const url =
      `https://api.weixin.qq.com/sns/jscode2session` +
      `?appid=${this.appId}` +
      `&secret=${this.appSecret}` +
      `&js_code=${encodeURIComponent(code)}` +
      `&grant_type=authorization_code`;

    const response = await fetch(url);
    const data = await response.json();

    if (data.errcode) {
      throw new HttpException(
        `WeChat code2session failed: ${data.errmsg}`,
        HttpStatus.BAD_REQUEST,
      );
    }

    return {
      openid: data.openid,
      session_key: data.session_key,
      unionid: data.unionid,
    };
  }

  async getPhoneNumberByCode(phoneCode: string): Promise<string> {
    const token = await this.accessToken.getAccessToken();
    const response = await fetch(
      `https://api.weixin.qq.com/wxa/business/getuserphonenumber?access_token=${token}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: phoneCode }),
      },
    );
    const data = (await response.json()) as PhoneNumberResult;
    const phone = data.phone_info?.purePhoneNumber;
    if (data.errcode || !phone) {
      throw new HttpException(
        `WeChat getPhoneNumber failed: ${data.errmsg ?? 'phone number missing'}`,
        HttpStatus.BAD_REQUEST,
      );
    }
    return phone;
  }

  /** @deprecated Remove after all deployed clients send phoneCode (tracked by #117). */
  decryptPhone(sessionKey: string, encryptedData: string, iv: string): string {
    const sessionKeyBuffer = Buffer.from(sessionKey, 'base64');
    const encryptedBuffer = Buffer.from(encryptedData, 'base64');
    const ivBuffer = Buffer.from(iv, 'base64');

    const decipher = crypto.createDecipheriv(
      'aes-128-cbc',
      sessionKeyBuffer,
      ivBuffer,
    );
    decipher.setAutoPadding(true);

    let decoded = decipher.update(encryptedBuffer, undefined, 'utf8');
    decoded += decipher.final('utf8');

    const phoneInfo = JSON.parse(decoded);
    return phoneInfo.phoneNumber || phoneInfo.purePhoneNumber || '';
  }
}
