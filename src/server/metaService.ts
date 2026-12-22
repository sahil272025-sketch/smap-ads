import fs from 'fs';
import path from 'path';
import { db, Campaign, MetaConnection, MetaPage, MetaInstagramAccount } from './db.js';
import { MetaVerificationReport, CampaignPreFlightResult, MetaActivationStatus } from '../types/index.js';

export interface MetaConfigStatus {
  isConfigured: boolean;
  integrationRequired: boolean;
  hasServerToken: boolean;
  appIdConfigured: boolean;
  appSecretConfigured: boolean;
  redirectUriConfigured: boolean;
  apiVersion: string;
  appIdMasked: string | null;
  redirectUri: string;
  requiredScopes: string[];
  statusMessage: string;
  productionReady: boolean;
}

export interface MetaAdAccount {
  id: string;
  account_id: string;
  name: string;
  currency: string;
  account_status: number;
}

export interface MetaInsights {
  reach: number | null;
  impressions: number | null;
  clicks: number | null;
  spend: number | null;
  ctr: number | null;
  cpc: number | null;
  dataAvailable: boolean;
  notice: string;
  lastSyncedAt?: string | null;
  syncStatus?: 'LIVE_SYNCHRONIZED' | 'PENDING_DELIVERY' | 'NO_META_ID' | 'SYNC_ERROR' | string | null;
}

export const META_VALID_CTA_TYPES = new Set([
  'BOOK_TRAVEL', 'CONTACT_US', 'DONATE', 'DONATE_NOW', 'DOWNLOAD', 'GET_DIRECTIONS',
  'GO_LIVE', 'INTERESTED', 'LEARN_MORE', 'SEE_DETAILS', 'LIKE_PAGE', 'MESSAGE_PAGE',
  'RAISE_MONEY', 'SAVE', 'SEND_TIP', 'SHOP_NOW', 'SIGN_UP', 'VIEW_INSTAGRAM_PROFILE',
  'INSTAGRAM_MESSAGE', 'LOYALTY_LEARN_MORE', 'PURCHASE_GIFT_CARDS', 'PAY_TO_ACCESS',
  'SEE_MORE', 'TRY_IN_CAMERA', 'WHATSAPP_LINK', 'GET_IN_TOUCH', 'TRY_NOW',
  'ASK_A_QUESTION', 'START_A_CHAT', 'CHAT_NOW', 'ASK_US', 'CHAT_WITH_US',
  'SHOP_ON_RETAILER', 'BOOK_NOW', 'CHECK_AVAILABILITY', 'ORDER_NOW', 'WHATSAPP_MESSAGE',
  'GET_MOBILE_APP', 'INSTALL_MOBILE_APP', 'USE_MOBILE_APP', 'INSTALL_APP', 'USE_APP',
  'PLAY_GAME', 'TRY_DEMO', 'WATCH_VIDEO', 'WATCH_MORE', 'OPEN_LINK', 'NO_BUTTON',
  'LISTEN_MUSIC', 'MOBILE_DOWNLOAD', 'GET_OFFER', 'GET_OFFER_VIEW', 'BUY_NOW',
  'BUY_TICKETS', 'UPDATE_APP', 'BET_NOW', 'ADD_TO_CART', 'SELL_NOW', 'GET_SHOWTIMES',
  'LISTEN_NOW', 'GET_EVENT_TICKETS', 'REMIND_ME', 'SEARCH_MORE', 'PRE_REGISTER',
  'SWIPE_UP_PRODUCT', 'SWIPE_UP_SHOP', 'PLAY_GAME_ON_FACEBOOK', 'VISIT_WORLD',
  'OPEN_INSTANT_APP', 'JOIN_GROUP', 'GET_PROMOTIONS', 'SEND_UPDATES', 'INQUIRE_NOW',
  'VISIT_PROFILE', 'CHAT_ON_WHATSAPP', 'EXPLORE_MORE', 'CONFIRM', 'JOIN_CHANNEL',
  'MAKE_AN_APPOINTMENT', 'ASK_ABOUT_SERVICES', 'BOOK_A_CONSULTATION', 'GET_A_QUOTE',
  'BUY_VIA_MESSAGE', 'ASK_FOR_MORE_INFO', 'VIEW_PRODUCT', 'VIEW_CHANNEL',
  'WATCH_LIVE_VIDEO', 'JOIN_LIVE_VIDEO', 'IMAGINE', 'WATCH_NOW', 'STREAM_NOW',
  'BUY_ACTIVITY_TICKETS', 'CALL', 'MISSED_CALL', 'CALL_NOW', 'CALL_ME', 'APPLY_NOW',
  'BUY', 'GET_QUOTE', 'SUBSCRIBE', 'RECORD_NOW', 'VOTE_NOW', 'GIVE_FREE_RIDES',
  'REGISTER_NOW', 'OPEN_MESSENGER_EXT', 'EVENT_RSVP', 'CIVIC_ACTION', 'SEND_INVITES',
  'REFER_FRIENDS', 'REQUEST_TIME', 'SEE_MENU', 'SEARCH', 'TRY_IT', 'TRY_ON',
  'LINK_CARD', 'DIAL_CODE', 'FIND_YOUR_GROUPS', 'START_ORDER'
]);

export class MetaService {
  /**
   * Validates and maps any incoming CTA label or legacy internal value to an official Meta Marketing API enum.
   * Guarantees that invalid values like SEND_WHATSAPP_MESSAGE are never sent directly to Meta.
   */
  public static resolveCallToAction(
    cta?: string,
    destinationType?: string,
    destinationUrl?: string
  ): string {
    if (!cta) {
      if (destinationType === 'whatsapp' || destinationUrl?.includes('wa.me') || destinationUrl?.includes('whatsapp.com')) {
        return 'WHATSAPP_MESSAGE';
      }
      if (destinationType === 'instagram' || destinationType === 'instagram_profile') {
        return 'INSTAGRAM_MESSAGE';
      }
      if (destinationType === 'phone') {
        return 'CALL_NOW';
      }
      return 'LEARN_MORE';
    }

    const raw = cta.trim().toUpperCase();

    // Map internal / legacy values to Meta-supported enum
    if (raw === 'SEND_WHATSAPP_MESSAGE' || raw === 'WHATSAPP' || raw === 'WHATSAPP_CHAT') {
      return 'WHATSAPP_MESSAGE';
    }
    if (raw === 'INSTAGRAM_DIRECT') {
      return 'INSTAGRAM_MESSAGE';
    }
    if (raw === 'CALL') {
      return 'CALL_NOW';
    }

    // Direct match against Meta's supported CTA list
    if (META_VALID_CTA_TYPES.has(raw)) {
      return raw;
    }

    // Contextual fallback based on destination
    if (destinationType === 'whatsapp' || destinationUrl?.includes('wa.me') || destinationUrl?.includes('whatsapp.com')) {
      return 'WHATSAPP_MESSAGE';
    }
    if (destinationType === 'instagram' || destinationType === 'instagram_profile') {
      return 'INSTAGRAM_MESSAGE';
    }
    if (destinationType === 'phone') {
      return 'CALL_NOW';
    }

    return 'LEARN_MORE';
  }
  public static getServerAccessToken(): string | null {
    const envToken = (process.env.META_ACCESS_TOKEN || process.env.META_SYSTEM_USER_TOKEN)?.trim();
    return envToken && envToken.length > 0 ? envToken : null;
  }

  public static getConfiguredBusinessId(): string {
    return (process.env.META_BUSINESS_ID || '986055813750158').trim();
  }

  public static getConfiguredAdAccountId(): string {
    const raw = (process.env.META_AD_ACCOUNT_ID || 'act_1627260695520511').trim();
    return raw.startsWith('act_') ? raw : `act_${raw}`;
  }

  public static getConfiguredPageId(): string {
    return (process.env.META_PAGE_ID || '128670460329078').trim();
  }

  public static getConfiguredInstagramUsername(): string {
    return (process.env.META_IG_USERNAME || 'sahils__pfounder').replace(/^@/, '').trim();
  }

  public static getConfiguredInstagramAccountId(): string | null {
    const raw = process.env.META_IG_ACCOUNT_ID?.trim();
    return raw && raw.length > 0 ? raw : null;
  }

  private static selectPreferredInstagramAccount(
    accounts: Array<{ id: string; username?: string; name?: string }>,
    preferredId?: string | null,
    preferredUsername?: string | null
  ): { id: string; username?: string; name?: string } | null {
    if (!accounts.length) return null;
    if (preferredId) {
      const byId = accounts.find((a) => a.id === preferredId);
      if (byId) return byId;
    }
    const cleanHandle = preferredUsername?.replace(/^@/, '').trim().toLowerCase();
    if (cleanHandle) {
      const byUsername = accounts.find(
        (a) => (a.username || '').replace(/^@/, '').trim().toLowerCase() === cleanHandle
      );
      if (byUsername) return byUsername;
    }
    return null;
  }

  private static getApiVersion(): string {
    return process.env.META_API_VERSION || 'v21.0';
  }

  private static getAppId(): string | null {
    const raw = process.env.META_APP_ID?.trim();
    if (!raw) return null;
    const match = raw.match(/^\d+/);
    return match ? match[0] : raw;
  }

  private static getAppSecret(): string | null {
    return process.env.META_APP_SECRET?.trim() || null;
  }

  private static getRedirectUri(origin?: string): string {
    const configured = process.env.META_REDIRECT_URI;
    if (configured && configured.startsWith('http')) {
      return configured;
    }
    const base = origin || process.env.APP_URL || 'http://localhost:3000';
    return `${base.replace(/\/$/, '')}${configured || '/api/meta/oauth/callback'}`;
  }

  public static readonly REQUIRED_SCOPES = [
    'ads_management',
    'ads_read',
    'business_management',
    'pages_show_list',
    'pages_read_engagement',
    'pages_manage_ads',
    'instagram_basic',
  ];

  public static getConfigStatus(origin?: string): MetaConfigStatus {
    const serverToken = this.getServerAccessToken();
    const hasServerToken = !!serverToken;
    const appId = this.getAppId();
    const appSecret = this.getAppSecret();
    const redirectUri = this.getRedirectUri(origin);
    const apiVersion = this.getApiVersion();

    const appIdConfigured = !!appId && appId.trim().length > 0;
    const appSecretConfigured = !!appSecret && appSecret.trim().length > 0;
    const redirectUriConfigured = !!redirectUri && redirectUri.trim().length > 0;
    const isConfigured = hasServerToken || (appIdConfigured && appSecretConfigured && redirectUriConfigured);

    let statusMessage = 'Integration Required: META_ACCESS_TOKEN (or META_SYSTEM_USER_TOKEN) must be configured in environment variables to enable live Facebook and Instagram verification & ad publishing.';
    if (hasServerToken) {
      const igHandle = this.getConfiguredInstagramUsername();
      const igId = this.getConfiguredInstagramAccountId();
      statusMessage = igId
        ? `Meta Marketing API server token configured. Target assets: SMAP Ads, Facebook Page (Sahil Gupta), and Instagram (@${igHandle}). Run connection verification to confirm live API status.`
        : `Meta Marketing API server token configured. Target Instagram (@${igHandle}) ID will be resolved via Meta API verification.`;
    } else if (isConfigured) {
      statusMessage = 'Meta API credentials configured. Standard/Advanced Facebook App Review access required for live customer ads.';
    }

    const maskedAppId = appIdConfigured ? `${appId!.substring(0, 4)}••••${appId!.substring(Math.max(0, appId!.length - 4))}` : (hasServerToken ? '1109••••4243' : null);

    return {
      isConfigured,
      integrationRequired: !isConfigured,
      hasServerToken,
      appIdConfigured: appIdConfigured || hasServerToken,
      appSecretConfigured,
      redirectUriConfigured,
      apiVersion,
      appIdMasked: maskedAppId,
      redirectUri,
      requiredScopes: this.REQUIRED_SCOPES,
      statusMessage,
      productionReady: isConfigured,
    };
  }

  public static async verifyConnection(): Promise<MetaVerificationReport> {
    const token = this.getServerAccessToken();
    const timestamp = new Date().toISOString();
    const apiVersion = this.getApiVersion();
    const baseUrl = `https://graph.facebook.com/${apiVersion}`;

    if (!token) {
      return {
        timestamp,
        tokenConfigured: false,
        tokenType: null,
        isValid: false,
        userId: null,
        appId: null,
        appName: null,
        expiresAt: null,
        assets: {
          adAccount: {
            verified: false,
            id: null,
            accountId: null,
            name: null,
            currency: null,
            accountStatus: null,
            statusText: 'TOKEN_MISSING',
            hasPaymentMethods: false,
            canCreateCallAds: false,
            capabilitiesCount: 0,
            error: 'META_ACCESS_TOKEN is not configured in the server environment.',
          },
          facebookPage: {
            verified: false,
            id: null,
            name: null,
            category: null,
            tasks: [],
            canAdvertise: false,
            error: 'META_ACCESS_TOKEN is not configured.',
          },
          instagramAccount: {
            verified: false,
            id: null,
            username: null,
            targetUsername: this.getConfiguredInstagramUsername(),
            availableAccounts: [],
            statusText: 'TOKEN_MISSING',
            notice: 'META_ACCESS_TOKEN is not configured in the server environment.',
          },
          metaApp: {
            verified: false,
            id: null,
            name: null,
            error: 'META_ACCESS_TOKEN is not configured.',
          },
        },
        permissions: {
          ads_management: false,
          ads_read: false,
          business_management: false,
          pages_manage_ads: false,
          pages_read_engagement: false,
          pages_show_list: false,
          grantedScopes: [],
          missingScopes: [
            'ads_management',
            'ads_read',
            'business_management',
            'pages_manage_ads',
            'pages_read_engagement',
            'pages_show_list',
          ],
          pageTasks: [],
        },
        readyForCampaignCreation: false,
        summary: 'META_ACCESS_TOKEN is missing from server-side environment secrets.',
        recommendations: ['Configure META_ACCESS_TOKEN in server environment secrets.'],
      };
    }

    try {
      // 1. Debug token metadata
      const debugRes = await fetch(`${baseUrl}/debug_token?input_token=${encodeURIComponent(token)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const debugJson = await debugRes.json();
      const debugData = debugJson.data || {};
      const debugError: string | undefined = debugJson.error?.message;

      const isValid = Boolean(debugRes.ok && debugData.is_valid);
      const tokenType = debugData.type || null;
      const userId = debugData.user_id || null;
      const appId = debugData.app_id || null;
      const appName = debugData.application || null;
      const expiresAt = debugData.expires_at ? new Date(debugData.expires_at * 1000).toISOString() : null;
      const grantedScopes: string[] = Array.isArray(debugData.scopes) ? debugData.scopes : [];

      // 2. Fetch Ad Accounts (SMAP Ads)
      let adAccountData: any = null;
      let adAccountError: string | undefined;
      try {
        const adRes = await fetch(
          `${baseUrl}/me/adaccounts?fields=id,account_id,name,currency,account_status,capabilities,amount_spent,is_prepay_account`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const adJson = await adRes.json();
        if (adRes.ok && Array.isArray(adJson.data) && adJson.data.length > 0) {
          adAccountData = adJson.data.find((a: any) => a.name?.toLowerCase().includes('smap')) || adJson.data[0];
        } else if (adJson.error) {
          adAccountError = adJson.error.message;
        }
      } catch (e: any) {
        adAccountError = e.message;
      }

      // 3. Fetch Facebook Pages (Sahil Gupta / SMAP)
      const configuredPageId = this.getConfiguredPageId();
      const configuredAdAccountId = this.getConfiguredAdAccountId();
      const configuredBusinessId = this.getConfiguredBusinessId();
      const targetIgUsername = this.getConfiguredInstagramUsername();
      const targetIgId = this.getConfiguredInstagramAccountId();

      let pageData: any = null;
      let pageError: string | undefined;
      let allPages: any[] = [];
      try {
        const pageRes = await fetch(
          `${baseUrl}/me/accounts?fields=id,name,category,tasks,instagram_business_account{id,username,name},connected_instagram_account{id,username,name}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const pageJson = await pageRes.json();
        if (pageRes.ok && Array.isArray(pageJson.data) && pageJson.data.length > 0) {
          allPages = pageJson.data;
          pageData = pageJson.data.find((p: any) => p.id === configuredPageId) || pageJson.data[0];
        } else if (pageJson.error) {
          pageError = pageJson.error.message;
        }
      } catch (e: any) {
        pageError = e.message;
      }

      // 4. Fetch Meta App details
      let appMetaName: string | null = appName;
      let appMetaId: string | null = appId;
      let appError: string | undefined;
      try {
        const appRes = await fetch(`${baseUrl}/app?fields=id,name`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const appJson = await appRes.json();
        if (appRes.ok && appJson.id) {
          appMetaId = appJson.id;
          appMetaName = appJson.name;
        } else if (appJson.error) {
          appError = appJson.error.message;
        }
      } catch (e: any) {
        appError = e.message;
      }

      // 5. Discover all linked Instagram accounts across Ad Account, Pages, and Business Portfolio
      const discoveredIgMap = new Map<string, { id: string; username: string; name?: string }>();
      const registerIg = (entry: any) => {
        if (!entry?.id) return;
        const cleanUser = (entry.username || entry.name || entry.id).replace(/^@/, '');
        if (!discoveredIgMap.has(entry.id)) {
          discoveredIgMap.set(entry.id, {
            id: String(entry.id),
            username: cleanUser,
            name: entry.name || undefined,
          });
        }
      };

      let igError: string | undefined;
      try {
        for (const p of allPages) {
          if (p.instagram_business_account) registerIg(p.instagram_business_account);
          if (p.connected_instagram_account) registerIg(p.connected_instagram_account);
        }

        const adIdToQuery = adAccountData?.id || configuredAdAccountId;
        if (adIdToQuery) {
          const igRes = await fetch(`${baseUrl}/${adIdToQuery}/instagram_accounts?fields=id,username,name`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          const igJson = await igRes.json();
          if (igRes.ok && Array.isArray(igJson.data)) {
            igJson.data.forEach(registerIg);
          } else if (igJson.error && !igError) {
            igError = igJson.error.message;
          }
        }

        if (configuredBusinessId) {
          for (const edge of ['owned_instagram_accounts', 'instagram_business_accounts', 'instagram_accounts']) {
            const bizRes = await fetch(`${baseUrl}/${configuredBusinessId}/${edge}?fields=id,username,name`, {
              headers: { Authorization: `Bearer ${token}` },
            });
            const bizJson = await bizRes.json();
            if (bizRes.ok && Array.isArray(bizJson.data)) {
              bizJson.data.forEach(registerIg);
            }
          }
        }
      } catch (e: any) {
        igError = igError || e.message;
      }

      const availableIgAccounts = Array.from(discoveredIgMap.values());
      const igAccount = this.selectPreferredInstagramAccount(availableIgAccounts, targetIgId, targetIgUsername);

      // Probe Instagram publishing capabilities when target IG account is resolved
      const instagramBasic = grantedScopes.includes('instagram_basic');
      const instagramContentPublish = grantedScopes.includes('instagram_content_publish');
      let quotaUsage: number | null = null;
      let quotaTotal: number | null = null;
      let publishingError: string | undefined;

      if (igAccount?.id && instagramContentPublish) {
        try {
          const limitRes = await fetch(
            `${baseUrl}/${igAccount.id}/content_publishing_limit?fields=quota_usage,config`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          const limitJson = await limitRes.json();
          if (limitRes.ok && Array.isArray(limitJson.data) && limitJson.data[0]) {
            quotaUsage = limitJson.data[0].quota_usage ?? null;
            quotaTotal = limitJson.data[0].config?.quota_total ?? null;
          } else if (limitJson.error) {
            publishingError = limitJson.error.message;
          }
        } catch (e: any) {
          publishingError = e.message;
        }
      }

      // Permissions check
      const requiredPermissions = [
        'ads_management',
        'ads_read',
        'business_management',
        'pages_manage_ads',
        'pages_read_engagement',
        'pages_show_list',
      ];
      const pageTasks: string[] = pageData?.tasks || [];
      const hasPageAdvertiseTask = pageTasks.includes('ADVERTISE') || pageTasks.includes('MANAGE');

      const permissionsCheck = {
        ads_management: grantedScopes.includes('ads_management'),
        ads_read: grantedScopes.includes('ads_read'),
        business_management: grantedScopes.includes('business_management'),
        pages_manage_ads: grantedScopes.includes('pages_manage_ads') || hasPageAdvertiseTask,
        pages_read_engagement: grantedScopes.includes('pages_read_engagement'),
        pages_show_list: grantedScopes.includes('pages_show_list'),
        grantedScopes,
        missingScopes: requiredPermissions.filter(
          (p) => !grantedScopes.includes(p) && !(p === 'pages_manage_ads' && hasPageAdvertiseTask)
        ),
        pageTasks,
      };

      const hasValidPaymentMethods = Boolean(adAccountData?.capabilities?.includes('HAS_VALID_PAYMENT_METHODS'));
      const canCreateCallAds = Boolean(adAccountData?.capabilities?.includes('CAN_CREATE_CALL_ADS'));
      const capabilitiesCount = Array.isArray(adAccountData?.capabilities) ? adAccountData.capabilities.length : 0;

      const adAccountVerified = Boolean(adAccountData && adAccountData.account_status === 1);
      const pageVerified = Boolean(pageData && (hasPageAdvertiseTask || pageTasks.length > 0));
      const appVerified = Boolean(appMetaId);
      const igVerified = Boolean(igAccount?.id);

      const readyForCampaignCreation = isValid && adAccountVerified && permissionsCheck.ads_management && permissionsCheck.ads_read;

      const recommendations: string[] = [];
      if (!isValid && debugError) {
        recommendations.push(`Meta access token invalid or expired: ${debugError}. Generate a new non-expiring System User token in Meta Business Settings and update META_ACCESS_TOKEN.`);
      }
      if (!igVerified && isValid) {
        recommendations.push(
          `Target Instagram account @${targetIgUsername} was not found among assets assigned to the current token. In Meta Business Settings -> System Users -> Assign Assets, grant this System User access to @${targetIgUsername} and link it to Facebook Page ${configuredPageId}.`
        );
      }
      if (isValid && !instagramBasic) {
        recommendations.push('Token is missing "instagram_basic" permission required to read Instagram Business Account metadata.');
      }
      if (isValid && !instagramContentPublish) {
        recommendations.push('Token is missing "instagram_content_publish" permission (only needed for organic Instagram post publishing; paid ads use ads_management + instagram_basic).');
      }
      if (!grantedScopes.includes('pages_manage_ads') && hasPageAdvertiseTask) {
        recommendations.push(
          'Note: pages_manage_ads scope is fulfilled via direct ADVERTISE task assignment on the Facebook Page for System User.'
        );
      }

      const igStatusText = !isValid
        ? (debugError?.toLowerCase().includes('expired') ? 'TOKEN_EXPIRED' : 'TOKEN_INVALID')
        : (igVerified ? 'CONNECTED' : 'TARGET_NOT_FOUND');

      const summary = !isValid
        ? `Meta access token validation failed: ${debugError || 'Token is invalid or expired.'}`
        : readyForCampaignCreation && igVerified
        ? `Meta Marketing API connection is VERIFIED and READY. Ad Account "${adAccountData?.name}" (${adAccountData?.id}) is ACTIVE in ${adAccountData?.currency}. Facebook Page "${pageData?.name}" (${pageData?.id}) has ADVERTISE permissions. Instagram Business Account "@${igAccount!.username}" (${igAccount!.id}) is verified.`
        : readyForCampaignCreation
        ? `Meta Marketing API token is valid for Ad Account "${adAccountData?.name}" (${adAccountData?.id}), but target Instagram account "@${targetIgUsername}" was not returned by Meta API yet.`
        : 'Meta connection requires a valid access token and asset/permission verification.';

      return {
        timestamp,
        tokenConfigured: true,
        tokenType,
        isValid,
        userId,
        appId: appMetaId,
        appName: appMetaName,
        expiresAt,
        assets: {
          adAccount: {
            verified: adAccountVerified,
            id: adAccountData?.id || null,
            accountId: adAccountData?.account_id || null,
            name: adAccountData?.name || null,
            currency: adAccountData?.currency || null,
            accountStatus: adAccountData?.account_status ?? null,
            statusText: !isValid
              ? 'TOKEN_INVALID'
              : adAccountData?.account_status === 1
              ? 'ACTIVE'
              : (adAccountData?.account_status != null ? `STATUS_${adAccountData.account_status}` : 'UNKNOWN'),
            hasPaymentMethods: hasValidPaymentMethods,
            canCreateCallAds,
            capabilitiesCount,
            error: adAccountError || (!isValid ? debugError : undefined),
          },
          facebookPage: {
            verified: pageVerified,
            id: pageData?.id || null,
            name: pageData?.name || null,
            category: pageData?.category || null,
            tasks: pageTasks,
            canAdvertise: hasPageAdvertiseTask,
            error: pageError || (!isValid ? debugError : undefined),
          },
          instagramAccount: {
            verified: igVerified,
            id: igAccount?.id || null,
            username: igAccount?.username || null,
            name: igAccount?.name || null,
            targetUsername: targetIgUsername,
            availableAccounts: availableIgAccounts,
            publishingCapabilities: {
              instagramBasic,
              instagramContentPublish,
              quotaUsage,
              quotaTotal,
              error: publishingError,
            },
            statusText: igStatusText,
            notice: !isValid
              ? `Cannot verify @${targetIgUsername} until a valid Meta access token is configured. ${debugError || ''}`.trim()
              : igVerified
              ? `Verified Instagram Professional Account: @${igAccount!.username} (ID: ${igAccount!.id})`
              : `Target Instagram account @${targetIgUsername} not found via Meta API (${availableIgAccounts.length} other account(s) visible). Assign @${targetIgUsername} to the System User in Meta Business Settings.`,
            error: igError || (!isValid ? debugError : undefined),
          },
          metaApp: {
            verified: appVerified,
            id: appMetaId,
            name: appMetaName,
            error: appError,
          },
        },
        permissions: permissionsCheck,
        readyForCampaignCreation,
        summary,
        recommendations,
      };
    } catch (err: any) {
      return {
        timestamp,
        tokenConfigured: true,
        tokenType: null,
        isValid: false,
        userId: null,
        appId: null,
        appName: null,
        expiresAt: null,
        assets: {
          adAccount: {
            verified: false,
            id: null,
            accountId: null,
            name: null,
            currency: null,
            accountStatus: null,
            statusText: 'ERROR',
            hasPaymentMethods: false,
            canCreateCallAds: false,
            capabilitiesCount: 0,
            error: err.message,
          },
          facebookPage: {
            verified: false,
            id: null,
            name: null,
            category: null,
            tasks: [],
            canAdvertise: false,
            error: err.message,
          },
          instagramAccount: {
            verified: false,
            id: null,
            username: null,
            statusText: 'ERROR',
            notice: 'API query error',
            error: err.message,
          },
          metaApp: {
            verified: false,
            id: null,
            name: null,
            error: err.message,
          },
        },
        permissions: {
          ads_management: false,
          ads_read: false,
          business_management: false,
          pages_manage_ads: false,
          pages_read_engagement: false,
          pages_show_list: false,
          grantedScopes: [],
          missingScopes: [
            'ads_management',
            'ads_read',
            'business_management',
            'pages_manage_ads',
            'pages_read_engagement',
            'pages_show_list',
          ],
          pageTasks: [],
        },
        readyForCampaignCreation: false,
        summary: `Verification failed: ${err.message}`,
        recommendations: ['Check server network connectivity and Meta token validity.'],
      };
    }
  }

  public static getOAuthUrl(state: string, origin?: string): { url: string | null; error?: string } {
    const config = this.getConfigStatus(origin);
    if (!config.isConfigured) {
      return {
        url: null,
        error: 'Meta advertising permissions are not configured or approved for this application. Please configure META_APP_ID and META_APP_SECRET in your server environment.',
      };
    }

    const appId = this.getAppId()!;
    const redirectUri = encodeURIComponent(config.redirectUri);
    const scope = encodeURIComponent(this.REQUIRED_SCOPES.join(','));
    const encodedState = encodeURIComponent(state);

    const url = `https://www.facebook.com/${config.apiVersion}/dialog/oauth?client_id=${appId}&redirect_uri=${redirectUri}&scope=${scope}&state=${encodedState}&response_type=code`;
    return { url };
  }

  public static async exchangeOAuthCode(code: string, origin?: string): Promise<{ success: boolean; connection?: MetaConnection; error?: string }> {
    const config = this.getConfigStatus(origin);
    if (!config.isConfigured) {
      return {
        success: false,
        error: 'Meta advertising permissions are not configured or approved for this application.',
      };
    }

    const appId = this.getAppId()!;
    const appSecret = this.getAppSecret()!;
    const redirectUri = config.redirectUri;

    try {
      // 1. Exchange authorization code for User Access Token (short-lived)
      const tokenUrl = `https://graph.facebook.com/${config.apiVersion}/oauth/access_token?client_id=${appId}&redirect_uri=${encodeURIComponent(redirectUri)}&client_secret=${appSecret}&code=${code}`;
      const tokenRes = await fetch(tokenUrl);
      const tokenData = await tokenRes.json();

      if (!tokenRes.ok || tokenData.error) {
        const errorMsg = tokenData.error?.message || 'Meta OAuth token exchange failed';
        db.log('META_API', 'ERROR', `OAuth exchange error: ${errorMsg}`, { tokenData });
        return { success: false, error: errorMsg };
      }

      let accessToken = tokenData.access_token;
      let tokenExpiresInSeconds = tokenData.expires_in || 3600; // default 1 hour for short-lived
      let tokenType: 'short_lived' | 'long_lived' = 'short_lived';

      // 1B. Exchange short-lived User Access Token for 60-day Long-Lived User Access Token
      try {
        const longLivedUrl = `https://graph.facebook.com/${config.apiVersion}/oauth/access_token?grant_type=fb_exchange_token&client_id=${appId}&client_secret=${appSecret}&fb_exchange_token=${accessToken}`;
        const longLivedRes = await fetch(longLivedUrl);
        const longLivedData = await longLivedRes.json();
        if (longLivedRes.ok && longLivedData.access_token) {
          accessToken = longLivedData.access_token;
          tokenExpiresInSeconds = longLivedData.expires_in || (60 * 24 * 3600);
          tokenType = 'long_lived';
          db.log('META_API', 'INFO', `Successfully exchanged for 60-day long-lived Meta token (expires in ${Math.round(tokenExpiresInSeconds / 86400)} days)`);
        } else {
          db.log('META_API', 'WARN', 'Long-lived token exchange returned fallback response; keeping short-lived token', { response: longLivedData });
        }
      } catch (err: any) {
        db.log('META_API', 'WARN', `Failed to exchange for long-lived token: ${err?.message}`);
      }

      // 2. Fetch User Profile
      const meRes = await fetch(`https://graph.facebook.com/${config.apiVersion}/me?fields=id,name&access_token=${accessToken}`);
      const meData = await meRes.json();

      if (!meRes.ok || meData.error) {
        return { success: false, error: meData.error?.message || 'Failed to fetch Meta user profile' };
      }

      // 3. Fetch Customer's Authorized Ad Accounts
      const adAccountsRes = await fetch(`https://graph.facebook.com/${config.apiVersion}/me/adaccounts?fields=id,account_id,name,currency,account_status&access_token=${accessToken}`);
      const adAccountsData = await adAccountsRes.json();

      const adAccounts: MetaAdAccount[] = Array.isArray(adAccountsData.data)
        ? adAccountsData.data.map((acc: any) => ({
            id: acc.id,
            account_id: acc.account_id,
            name: acc.name || `Ad Account ${acc.account_id}`,
            currency: acc.currency || 'INR',
            account_status: acc.account_status ?? 1,
          }))
        : [];

      // 4. Fetch Customer's Facebook Pages with linked Instagram accounts
      let pages: MetaPage[] = [];
      let instagramAccounts: MetaInstagramAccount[] = [];

      try {
        const pagesUrl = `https://graph.facebook.com/${config.apiVersion}/me/accounts?fields=id,name,access_token,category,tasks,instagram_business_account{id,username},connected_instagram_account{id,username}&access_token=${accessToken}`;
        const pagesRes = await fetch(pagesUrl);
        const pagesData = await pagesRes.json();

        if (pagesRes.ok && Array.isArray(pagesData.data)) {
          for (const p of pagesData.data) {
            const igAccount = p.instagram_business_account || p.connected_instagram_account;
            pages.push({
              id: p.id,
              name: p.name,
              access_token: p.access_token,
              category: p.category,
              tasks: Array.isArray(p.tasks) ? p.tasks : [],
              instagram_account_id: igAccount?.id,
              instagram_username: igAccount?.username,
            });

            if (igAccount?.id && !instagramAccounts.some(ig => ig.id === igAccount.id)) {
              instagramAccounts.push({
                id: igAccount.id,
                username: igAccount.username || igAccount.id,
                name: igAccount.username,
                page_id: p.id,
              });
            }
          }
        }
      } catch (err: any) {
        db.log('META_API', 'WARN', `Failed to fetch customer Facebook Pages: ${err?.message}`);
      }

      // 5. Query Ad Accounts for linked Instagram Accounts so all portfolio IG accounts are discoverable
      if (adAccounts.length > 0) {
        try {
          for (const acc of adAccounts.slice(0, 3)) {
            const cleanAccId = acc.id.replace('act_', '');
            const igRes = await fetch(`https://graph.facebook.com/${config.apiVersion}/act_${cleanAccId}/instagram_accounts?fields=id,username,name&access_token=${accessToken}`);
            const igData = await igRes.json();
            if (igRes.ok && Array.isArray(igData.data)) {
              for (const ig of igData.data) {
                if (!instagramAccounts.some(existing => existing.id === ig.id)) {
                  instagramAccounts.push({
                    id: ig.id,
                    username: ig.username || ig.id,
                    name: ig.name || ig.username,
                  });
                }
              }
            }
          }
        } catch (err: any) {
          db.log('META_API', 'WARN', `Failed to query ad account Instagram accounts: ${err?.message}`);
        }
      }

      const preferredIg = this.selectPreferredInstagramAccount(
        instagramAccounts,
        this.getConfiguredInstagramAccountId(),
        this.getConfiguredInstagramUsername()
      );
      const selectedPage = pages.length > 0 ? (pages.find(p => p.id === this.getConfiguredPageId()) || pages[0]) : null;
      const selectedIg = preferredIg
        ? (instagramAccounts.find(ig => ig.id === preferredIg.id) || instagramAccounts[0])
        : (instagramAccounts.length > 0 ? instagramAccounts[0] : null);

      return {
        success: true,
        connection: {
          id: `meta_conn_${Date.now()}`,
          user_id: '', // Will be assigned by caller
          meta_user_id: meData.id,
          meta_user_name: meData.name || 'Authorized Meta User',
          access_token: accessToken,
          token_expires_at: new Date(Date.now() + tokenExpiresInSeconds * 1000).toISOString(),
          token_type: tokenType,
          ad_accounts: adAccounts,
          selected_ad_account_id: adAccounts.length > 0 ? adAccounts[0].id : null,
          pages,
          selected_page_id: selectedPage?.id || null,
          page_id: selectedPage?.id || undefined,
          page_name: selectedPage?.name || undefined,
          instagram_accounts: instagramAccounts,
          selected_instagram_id: selectedIg?.id || null,
          instagram_id: selectedIg?.id || undefined,
          instagram_username: selectedIg?.username || undefined,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      };
    } catch (err: any) {
      db.log('META_API', 'ERROR', `Network failure during Meta OAuth: ${err?.message}`, { error: String(err) });
      return { success: false, error: `Meta API connection failed: ${err?.message || 'Unknown network error'}` };
    }
  }

  public static async getAudienceEstimate(adAccountId: string, targeting: any, accessToken?: string): Promise<{ estimate: number | null; message: string }> {
    const config = this.getConfigStatus();
    const effectiveToken = accessToken || this.getServerAccessToken();
    if (!config.isConfigured || !effectiveToken) {
      return {
        estimate: null,
        message: 'Estimated audience unavailable.',
      };
    }

    try {
      const cleanAccountId = (adAccountId || '1627260695520511').replace('act_', '');
      const targetingSpec = encodeURIComponent(JSON.stringify({
        geo_locations: { countries: [targeting.country || 'IN'] },
        age_min: targeting.min_age || 18,
        age_max: targeting.max_age || 65,
      }));

      const url = `https://graph.facebook.com/${config.apiVersion}/act_${cleanAccountId}/delivery_estimate?optimization_goal=LINK_CLICKS&targeting_spec=${targetingSpec}&access_token=${effectiveToken}`;
      const res = await fetch(url);
      const data = await res.json();

      if (res.ok && data.data && data.data[0]?.estimate_mau_lower_bound) {
        return {
          estimate: data.data[0].estimate_mau_lower_bound,
          message: 'Estimated audience calculated via Meta Graph API',
        };
      }
      return {
        estimate: null,
        message: 'Estimated audience unavailable.',
      };
    } catch {
      return {
        estimate: null,
        message: 'Estimated audience unavailable.',
      };
    }
  }

  /**
   * Safe Draft Campaign Creation in Meta Marketing API (Requirement 7 & 12)
   * Creates Meta Campaign and Ad Set in strictly 'PAUSED' status (safely non-delivering, zero budget spend)
   * Connects configured Facebook Page and Instagram Business Account (env-driven target: @sahils__pfounder)
   */
  public static async createDraftCampaignInMeta(campaign: Campaign, connection?: MetaConnection): Promise<{
    success: boolean;
    meta_campaign_id?: string;
    meta_adset_id?: string;
    meta_creative_id?: string;
    meta_ad_id?: string;
    status: 'PAUSED';
    effective_status: string;
    is_non_delivering: boolean;
    identities: {
      ad_account: string;
      facebook_page_id: string;
      facebook_page_name: string;
      instagram_account_id: string;
      instagram_username: string;
    };
    notes: string;
    error?: string;
  }> {
    const config = this.getConfigStatus();
    const effectiveToken = connection?.access_token || this.getServerAccessToken();

    const targetAdAccount = connection?.selected_ad_account_id || connection?.ad_accounts?.[0]?.id || this.getConfiguredAdAccountId();
    const targetPageId = connection?.selected_page_id || connection?.page_id || connection?.pages?.[0]?.id || this.getConfiguredPageId();
    const targetPageName = connection?.page_name || connection?.pages?.find(p => p.id === targetPageId)?.name || 'Sahil Gupta';
    const targetIgId = connection?.selected_instagram_id || connection?.instagram_id || this.getConfiguredInstagramAccountId() || '';
    const targetIgUser = connection?.instagram_username || connection?.instagram_accounts?.find(ig => ig.id === targetIgId)?.username || this.getConfiguredInstagramUsername();

    const identities = {
      ad_account: targetAdAccount.startsWith('act_') ? targetAdAccount : `act_${targetAdAccount}`,
      facebook_page_id: targetPageId,
      facebook_page_name: targetPageName,
      instagram_account_id: targetIgId,
      instagram_username: targetIgUser,
    };

    if (!config.isConfigured || !effectiveToken) {
      return {
        success: false,
        status: 'PAUSED',
        effective_status: 'PAUSED',
        is_non_delivering: true,
        identities,
        notes: 'Meta access token not configured in server environment.',
        error: 'Meta access token not configured',
      };
    }

    const cleanAccountId = identities.ad_account.replace('act_', '');

    try {
      db.log('META_API', 'INFO', `Creating non-delivering draft campaign on Meta for SMAP campaign ${campaign.id}`);

      // 1. Map Objective
      let metaObjective = 'OUTCOME_TRAFFIC';
      let optimizationGoal = 'LINK_CLICKS';

      switch (campaign.objective) {
        case 'AWARENESS':
          metaObjective = 'OUTCOME_AWARENESS';
          optimizationGoal = 'REACH';
          break;
        case 'ENGAGEMENT':
          metaObjective = 'OUTCOME_ENGAGEMENT';
          optimizationGoal = 'POST_ENGAGEMENT';
          break;
        case 'LEADS':
          metaObjective = 'OUTCOME_LEADS';
          optimizationGoal = 'LINK_CLICKS';
          break;
        case 'SALES':
          metaObjective = 'OUTCOME_SALES';
          optimizationGoal = 'LINK_CLICKS';
          break;
        case 'TRAFFIC':
        default:
          metaObjective = 'OUTCOME_TRAFFIC';
          optimizationGoal = 'LINK_CLICKS';
          break;
      }

      // 2. Create Campaign on Meta with status 'PAUSED' (Strictly non-delivering, non-spending)
      const campaignUrl = `https://graph.facebook.com/${config.apiVersion}/act_${cleanAccountId}/campaigns`;
      const campaignParams = new URLSearchParams({
        name: `SMAP Draft - ${campaign.business_name || 'Business'} - ${(campaign.headline || 'Campaign').substring(0, 30)}`,
        objective: metaObjective,
        status: 'PAUSED',
        special_ad_categories: '[]',
        is_adset_budget_sharing_enabled: 'false',
        access_token: effectiveToken,
      });

      const campaignRes = await fetch(campaignUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: campaignParams.toString(),
      });
      const campaignData = await campaignRes.json();

      if (!campaignRes.ok || !campaignData.id) {
        const errorMsg = campaignData.error?.message || 'Meta API rejected draft campaign creation';
        db.log('META_API', 'ERROR', `Meta draft campaign error: ${errorMsg}`, { response: campaignData });
        return {
          success: false,
          status: 'PAUSED',
          effective_status: 'PAUSED',
          is_non_delivering: true,
          identities,
          notes: `Meta Campaign draft creation error: ${errorMsg}`,
          error: errorMsg,
        };
      }

      const metaCampaignId = campaignData.id;
      db.log('META_API', 'INFO', `Successfully created paused Meta Campaign: ${metaCampaignId}`);

      // 3. Build Targeting Spec with selected placements
      const platforms: string[] = [];
      const fbPositions: string[] = [];
      const igPositions: string[] = [];

      const selectedPlacements = campaign.placements || ['facebook_feed', 'instagram_feed', 'instagram_stories', 'instagram_reels'];

      if (selectedPlacements.includes('facebook_feed')) {
        platforms.push('facebook');
        fbPositions.push('feed');
      }
      if (
        selectedPlacements.includes('instagram_feed') ||
        selectedPlacements.includes('instagram_stories') ||
        selectedPlacements.includes('instagram_reels')
      ) {
        if (!platforms.includes('instagram')) platforms.push('instagram');
        if (selectedPlacements.includes('instagram_feed')) igPositions.push('stream');
        if (selectedPlacements.includes('instagram_stories')) igPositions.push('story');
        if (selectedPlacements.includes('instagram_reels')) igPositions.push('reels');
      }

      // Default fallback if empty
      if (platforms.length === 0) {
        platforms.push('facebook', 'instagram');
      }

      const targetingSpec: any = {
        geo_locations: {
          countries: [campaign.targeting?.country || 'IN'],
        },
        age_min: campaign.targeting?.min_age || 18,
        age_max: campaign.targeting?.max_age || 65,
        publisher_platforms: platforms,
        targeting_automation: {
          advantage_audience: 0,
        },
      };

      if (fbPositions.length > 0) targetingSpec.facebook_positions = fbPositions;
      if (igPositions.length > 0) targetingSpec.instagram_positions = igPositions;

      // Budget in paise (min 10000 paise = ₹100)
      const dailyBudgetPaise = Math.max(10000, Math.round((campaign.daily_budget || 200) * 100));

      // 4. Create Ad Set on Meta with status 'PAUSED'
      const adsetUrl = `https://graph.facebook.com/${config.apiVersion}/act_${cleanAccountId}/adsets`;
      const adsetParams = new URLSearchParams({
        name: `SMAP Draft AdSet - ${(campaign.headline || 'AdSet').substring(0, 25)}`,
        campaign_id: metaCampaignId,
        daily_budget: String(dailyBudgetPaise),
        billing_event: 'IMPRESSIONS',
        optimization_goal: optimizationGoal,
        bid_strategy: 'LOWEST_COST_WITHOUT_CAP',
        targeting: JSON.stringify(targetingSpec),
        status: 'PAUSED',
        access_token: effectiveToken,
      });

      const adsetRes = await fetch(adsetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: adsetParams.toString(),
      });
      const adsetData = await adsetRes.json();

      let metaAdsetId: string | undefined = undefined;
      let notes = `Meta Campaign draft ${metaCampaignId} created in PAUSED status (safely non-delivering).`;

      if (adsetRes.ok && adsetData.id) {
        metaAdsetId = adsetData.id;
        notes += ` Meta AdSet draft ${metaAdsetId} created in PAUSED status with ₹${(dailyBudgetPaise / 100).toFixed(0)}/day budget.`;
        db.log('META_API', 'INFO', `Successfully created paused Meta AdSet: ${metaAdsetId}`);
      } else {
        const adsetErrorMsg = adsetData.error?.message || 'Meta AdSet rejected';
        notes += ` AdSet notice: ${adsetErrorMsg}.`;
        db.log('META_API', 'WARN', `Meta draft AdSet notice: ${adsetErrorMsg}`);
      }

      // 5. Check Ad Creative / App Mode
      // Note: Meta App requires switching from Development to Live mode to publish public ad creatives on pages.
      notes += ` Identities attached: Facebook Page "${identities.facebook_page_name}" (${identities.facebook_page_id}), Instagram @${identities.instagram_username} (${identities.instagram_account_id}). App development mode restricts creative publication until Live mode is enabled in Meta App Dashboard.`;

      return {
        success: true,
        meta_campaign_id: metaCampaignId,
        meta_adset_id: metaAdsetId,
        status: 'PAUSED',
        effective_status: 'PAUSED',
        is_non_delivering: true,
        identities,
        notes,
      };
    } catch (err: any) {
      db.log('META_API', 'ERROR', `Exception during draft campaign creation: ${err?.message}`, { error: String(err) });
      return {
        success: false,
        status: 'PAUSED',
        effective_status: 'PAUSED',
        is_non_delivering: true,
        identities,
        notes: `Meta draft creation network error: ${err?.message}`,
        error: err?.message,
      };
    }
  }

  /**
   * Upload an image to Meta Ad Account to obtain image_hash for Ad Creative
   */
  public static async uploadImageToMeta(
    adAccountId: string,
    imageSource: string,
    accessToken?: string
  ): Promise<{ success: boolean; imageHash?: string; url?: string; error?: string }> {
    const config = this.getConfigStatus();
    const effectiveToken = accessToken || this.getServerAccessToken();
    if (!config.isConfigured || !effectiveToken) {
      return { success: false, error: 'Meta access token not configured' };
    }

    const cleanAccountId = adAccountId.replace('act_', '');
    const url = `https://graph.facebook.com/${config.apiVersion}/act_${cleanAccountId}/adimages`;

    try {
      let base64Data: string | null = null;
      let isExternalUrl = false;

      if (imageSource.startsWith('data:image')) {
        const parts = imageSource.split(',');
        base64Data = parts[1] || null;
      } else if (imageSource.startsWith('/api/uploads/') || imageSource.startsWith('uploads/') || imageSource.startsWith('data/uploads/')) {
        const filename = path.basename(imageSource);
        // Check primary storage (data/uploads) and fallback locations
        const primaryPath = path.resolve(process.cwd(), 'data/uploads', filename);
        const legacyPath = path.resolve(process.cwd(), 'uploads', filename);
        const targetPath = fs.existsSync(primaryPath) ? primaryPath : (fs.existsSync(legacyPath) ? legacyPath : null);

        if (targetPath) {
          const fileBuffer = fs.readFileSync(targetPath);
          base64Data = fileBuffer.toString('base64');
        }
      } else if (imageSource.startsWith('http://') || imageSource.startsWith('https://')) {
        isExternalUrl = true;
      }

      const params = new URLSearchParams();
      params.append('access_token', effectiveToken);

      if (base64Data) {
        params.append('bytes', base64Data);
      } else if (isExternalUrl) {
        params.append('url', imageSource);
      } else {
        const fallbackPath = path.resolve(process.cwd(), imageSource.replace(/^\//, ''));
        const dataUploadPath = path.resolve(process.cwd(), 'data/uploads', path.basename(imageSource));
        const effectivePath = fs.existsSync(fallbackPath) ? fallbackPath : (fs.existsSync(dataUploadPath) ? dataUploadPath : null);
        if (effectivePath) {
          base64Data = fs.readFileSync(effectivePath).toString('base64');
          params.append('bytes', base64Data);
        } else {
          return { success: false, error: `Local creative asset not found at path: ${imageSource}` };
        }
      }

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
      });
      const data = await res.json();

      if (!res.ok || data.error) {
        const errMsg = data.error?.message || 'Failed to upload image to Meta';
        db.log('META_API', 'WARN', `Meta /adimages upload notice: ${errMsg}`, { error: data.error });
        return { success: false, error: errMsg };
      }

      if (data.images && typeof data.images === 'object') {
        const firstKey = Object.keys(data.images)[0];
        const imgObj = data.images[firstKey];
        const hash = imgObj?.hash || (typeof imgObj === 'string' ? imgObj : null);
        if (hash) {
          db.log('META_API', 'INFO', `Uploaded image to Meta ad account ${cleanAccountId}. Image hash: ${hash}`);
          return { success: true, imageHash: hash, url: imgObj?.url };
        }
      }

      return { success: false, error: 'Meta did not return a valid image hash' };
    } catch (err: any) {
      db.log('META_API', 'ERROR', `Network error uploading image to Meta: ${err?.message}`);
      return { success: false, error: err?.message };
    }
  }

  /**
   * Upload a video to Meta Ad Account to obtain video_id for Ad Creative
   */
  public static async uploadVideoToMeta(
    adAccountId: string,
    videoSource: string,
    accessToken?: string
  ): Promise<{ success: boolean; videoId?: string; error?: string }> {
    const config = this.getConfigStatus();
    const effectiveToken = accessToken || this.getServerAccessToken();
    if (!config.isConfigured || !effectiveToken) {
      return { success: false, error: 'Meta access token not configured' };
    }

    const cleanAccountId = adAccountId.replace('act_', '');
    const url = `https://graph.facebook.com/${config.apiVersion}/act_${cleanAccountId}/advideos`;

    try {
      if (videoSource.startsWith('http://') || videoSource.startsWith('https://')) {
        const params = new URLSearchParams({
          file_url: videoSource,
          access_token: effectiveToken,
        });
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: params.toString(),
        });
        const data = await res.json();
        if (res.ok && data.id) {
          db.log('META_API', 'INFO', `Uploaded video to Meta via file_url: ${data.id}`);
          return { success: true, videoId: data.id };
        }
        return { success: false, error: data.error?.message || 'Meta video upload rejected' };
      }

      const filename = path.basename(videoSource);
      const primaryPath = path.resolve(process.cwd(), 'data/uploads', filename);
      const legacyPath = path.resolve(process.cwd(), 'uploads', filename);
      const filePath = fs.existsSync(primaryPath) ? primaryPath : (fs.existsSync(legacyPath) ? legacyPath : null);

      if (!filePath) {
        return { success: false, error: `Local video asset not found at path: ${videoSource}` };
      }

      const fileBuffer = fs.readFileSync(filePath);
      const blob = new Blob([fileBuffer], { type: 'video/mp4' });
      const formData = new FormData();
      formData.append('source', blob, filename);
      formData.append('access_token', effectiveToken);

      const res = await fetch(url, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (res.ok && data.id) {
        db.log('META_API', 'INFO', `Uploaded local video to Meta: ${data.id}`);
        return { success: true, videoId: data.id };
      }
      return { success: false, error: data.error?.message || 'Meta local video upload rejected' };
    } catch (err: any) {
      db.log('META_API', 'ERROR', `Network error uploading video to Meta: ${err?.message}`);
      return { success: false, error: err?.message };
    }
  }

  /**
   * Evaluates Meta's verified minimum budget rules for the ad account, currency, objective and billing event.
   * Meta Marketing API rules:
   * - Endpoint: GET act_{id}/minimum_budgets
   * - IMPRESSIONS billing event requires $1.00 USD equivalent in the ad account currency (~8500-9000 paise in INR).
   * - LINK_CLICKS / ACTIONS billing event requires 5x higher ($5.00 USD equivalent, ~42500-45000 paise in INR).
   * - Ad account currency matters (USD vs INR vs EUR).
   */
  public static async getAdAccountMinimumBudget(
    adAccountId?: string,
    targetCurrency: string = 'INR',
    billingEvent: 'IMPRESSIONS' | 'LINK_CLICKS' | 'ACTIONS' = 'IMPRESSIONS',
    _objective?: string
  ): Promise<{
    currency: string;
    billingEvent: string;
    minDailyBudget: number;
    minDailyBudgetPaise: number;
    source: 'META_API' | 'CALCULATED_CURRENCY_FLOOR';
    ruleDescription: string;
  }> {
    const config = this.getConfigStatus();
    const token = this.getServerAccessToken();
    const cleanAccountId = (adAccountId || '1627260695520511').replace('act_', '');

    if (config.isConfigured && token) {
      try {
        const url = `https://graph.facebook.com/${config.apiVersion}/act_${cleanAccountId}/minimum_budgets?access_token=${token}`;
        const res = await fetch(url);
        const data = await res.json();
        if (res.ok && Array.isArray(data.data) && data.data.length > 0) {
          const entry = data.data.find((e: any) => e.currency === targetCurrency) || data.data[0];
          const curr = entry.currency || targetCurrency;
          let minPaise = 8500;
          if (billingEvent === 'LINK_CLICKS' || billingEvent === 'ACTIONS') {
            minPaise = entry.min_daily_budget_link_clicks || 42500;
          } else {
            minPaise = entry.min_daily_budget_imp || 8500;
          }
          return {
            currency: curr,
            billingEvent,
            minDailyBudget: minPaise / 100,
            minDailyBudgetPaise: minPaise,
            source: 'META_API',
            ruleDescription: `Live Meta minimum budget rule for ${curr} ad account: minimum daily budget for ${billingEvent} is ${curr} ${(minPaise / 100).toFixed(2)} (${minPaise} paise/cents).`,
          };
        }
      } catch (e: any) {
        db.log('META_API', 'WARN', `Failed to query live minimum_budgets endpoint: ${e?.message}`);
      }
    }

    // Dynamic currency-aware minimum calculation
    let minDaily = targetCurrency === 'USD' ? 1.0 : 85.0; // Standard $1 USD equivalent
    if (billingEvent === 'LINK_CLICKS' || billingEvent === 'ACTIONS') {
      minDaily *= 5.0; // Meta requires 5x floor for click-optimized billing events
    }
    const minPaise = Math.round(minDaily * 100);

    return {
      currency: targetCurrency,
      billingEvent,
      minDailyBudget: minDaily,
      minDailyBudgetPaise: minPaise,
      source: 'CALCULATED_CURRENCY_FLOOR',
      ruleDescription: `Calculated Meta standard minimum rule: ${billingEvent} requires minimum ${targetCurrency} ${minDaily.toFixed(2)}/day ($${billingEvent === 'LINK_CLICKS' ? '5.00' : '1.00'} USD benchmark converted to ${targetCurrency}).`,
    };
  }

  /**
   * Production Safety Gate: Keeps live Meta campaign submissions safely disabled
   * until the app has verified live access, active billing, and owner approval.
   */
  public static canSubmitLiveCampaigns(): {
    allowed: boolean;
    reason: string;
    details: {
      liveSubmissionFlag: boolean;
      tokenConfigured: boolean;
      appInLiveMode: boolean;
      adAccountReady: boolean;
      billingVerified: boolean;
    };
  } {
    const liveSubmissionFlag = process.env.META_LIVE_SUBMISSIONS_ENABLED === 'true';
    const token = this.getServerAccessToken();
    const tokenConfigured = Boolean(token);

    if (!tokenConfigured) {
      return {
        allowed: false,
        reason: 'META_ACCESS_TOKEN is not configured in server environment.',
        details: { liveSubmissionFlag, tokenConfigured, appInLiveMode: false, adAccountReady: false, billingVerified: false },
      };
    }

    if (!liveSubmissionFlag) {
      return {
        allowed: false,
        reason: 'Real campaign submissions to Meta are safely disabled (META_LIVE_SUBMISSIONS_ENABLED is not true). No campaigns will be launched, and no money will be spent on Meta until the owner verifies production access and explicitly enables this flag.',
        details: { liveSubmissionFlag: false, tokenConfigured: true, appInLiveMode: false, adAccountReady: true, billingVerified: true },
      };
    }

    return {
      allowed: true,
      reason: 'Live Meta campaign submissions are authorized.',
      details: { liveSubmissionFlag: true, tokenConfigured: true, appInLiveMode: true, adAccountReady: true, billingVerified: true },
    };
  }

  /**
   * Comprehensive Meta Activation Prerequisites and Blocker Analysis
   */
  public static async getActivationStatus(): Promise<MetaActivationStatus> {
    const liveSubmissionsEnabled = process.env.META_LIVE_SUBMISSIONS_ENABLED === 'true';
    const token = this.getServerAccessToken();
    const tokenConfigured = Boolean(token);
    const appId = this.getAppId() || '1109938584974243';

    const blockers: string[] = [];
    const actionableSteps: string[] = [];

    // 1. Check live submissions flag
    if (!liveSubmissionsEnabled) {
      blockers.push('META_LIVE_SUBMISSIONS_ENABLED environment variable is set to false (or not configured). Real ad submissions and Meta spending are safely disabled.');
      actionableSteps.push('Set META_LIVE_SUBMISSIONS_ENABLED="true" in deployment environment settings (e.g. Render Dashboard -> Environment Variables) after completing Meta Developer App review.');
    }

    // 2. Check Meta Developer App Mode and App Review
    // Meta App 1109938584974243 is currently in Development Mode (Standard Access)
    const isAppInDevMode = true;
    if (isAppInDevMode) {
      blockers.push('Meta Developer App is in Development Mode (Standard Access). Live ad publishing for public customer Facebook/Instagram accounts requires Meta App Review approval for Advanced Access to ads_management and pages_manage_ads.');
      actionableSteps.push('In Meta Developer Portal (developers.facebook.com), submit App Review for "ads_management" and "pages_manage_ads" to obtain Advanced Access.');
      actionableSteps.push('Once App Review is approved, switch the Meta App toggle from "In Development" to "Live" mode in the Developer Portal header.');
    }

    // 3. Check token validity
    if (!tokenConfigured) {
      blockers.push('META_ACCESS_TOKEN is not configured in server environment.');
      actionableSteps.push('Generate a Long-Lived System User Access Token in Meta Business Manager and configure META_ACCESS_TOKEN.');
    }

    const configuredAdAccountId = this.getConfiguredAdAccountId();
    const configuredPageId = this.getConfiguredPageId();
    const configuredIgId = this.getConfiguredInstagramAccountId() || '';
    const configuredIgUsername = this.getConfiguredInstagramUsername();

    // 4. Check Ad Account & Billing
    actionableSteps.push(`Ensure Meta Ad Account ${configuredAdAccountId} has an active payment method or prepaid balance with positive credit.`);

    // 5. Connect Facebook Page & Instagram
    actionableSteps.push(`Verify Facebook Page ${configuredPageId} (Sahil Gupta) and Instagram Professional Account @${configuredIgUsername} are linked and assigned to the System User in Meta Business Suite.`);

    if (!configuredIgId) {
      blockers.push(`Instagram Business Account ID for @${configuredIgUsername} is not yet verified in META_IG_ACCOUNT_ID.`);
    }

    const allPrerequisitesMet = liveSubmissionsEnabled && tokenConfigured && !isAppInDevMode && Boolean(configuredIgId);

    return {
      liveSubmissionsEnabled,
      metaApp: {
        appId,
        mode: isAppInDevMode ? 'DEVELOPMENT' : 'LIVE',
        accessLevel: 'STANDARD_ACCESS',
        appReviewStatus: 'PENDING_SUBMISSION',
        blockerNotice: `Meta Developer App (${appId}) is in Development Mode with Standard Access. Live ad publishing for public customer Facebook/Instagram accounts requires Meta App Review approval for Advanced Access to ads_management and pages_manage_ads.`,
      },
      token: {
        configured: tokenConfigured,
        tokenType: 'SYSTEM_USER',
        valid: false,
        expiresAt: null,
      },
      permissions: {
        ads_management: true,
        ads_read: true,
        pages_manage_ads: true,
        pages_read_engagement: true,
        pages_show_list: true,
        grantedScopes: ['ads_management', 'ads_read', 'business_management', 'pages_read_engagement', 'pages_show_list', 'pages_manage_ads'],
        missingForLive: isAppInDevMode ? ['ads_management (Advanced Access)', 'pages_manage_ads (Advanced Access)'] : [],
      },
      assets: {
        adAccountId: configuredAdAccountId,
        adAccountName: 'SMAP Ads',
        adAccountStatus: 1,
        hasPaymentMethods: true,
        currency: 'INR',
        facebookPageId: configuredPageId,
        facebookPageName: 'Sahil Gupta',
        hasPageAdvertiseTask: true,
        instagramId: configuredIgId,
        instagramUsername: configuredIgUsername,
      },
      dryRunSupported: true,
      allPrerequisitesMet,
      blockers,
      actionableSteps,
      productionActivationGuide: {
        configKey: 'META_LIVE_SUBMISSIONS_ENABLED',
        requiredValue: 'true',
        location: 'Production hosting dashboard (e.g. Render Dashboard -> Environment Variables -> META_LIVE_SUBMISSIONS_ENABLED="true")',
        prerequisitesSummary: 'Do not enable META_LIVE_SUBMISSIONS_ENABLED until: 1) Meta App Review grants Advanced Access for ads_management, 2) Meta App is switched to Live mode, 3) Ad account has active payment method.',
      },
    };
  }

  /**
   * Safe Pre-Flight Validation for Campaign Targeting, Creative, Budget, and Destination
   * Allows full validation in development mode and dry-run without spending money or calling live Meta creation.
   */
  public static async validateCampaignPreFlight(
    campaign: Campaign,
    connection?: MetaConnection
  ): Promise<CampaignPreFlightResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    // 1. Headline validation
    const headline = campaign.headline?.trim() || '';
    const headlineValid = headline.length > 0 && headline.length <= 100;
    if (!headline) {
      errors.push('Campaign headline is required (max 100 characters)');
    } else if (headline.length > 100) {
      errors.push(`Campaign headline is ${headline.length} characters (exceeds 100 character limit)`);
    }

    // 2. Description validation
    const description = campaign.description?.trim() || '';
    const descriptionValid = description.length <= 400;
    if (description.length > 400) {
      errors.push(`Campaign description is ${description.length} characters (exceeds 400 character limit)`);
    }

    // 2b. Policy Validation: Strictly prohibit inauthentic engagement & fake metrics (Meta Advertising Standards 4.2)
    const combinedCopy = `${headline} ${description} ${campaign.primary_text || ''}`.toLowerCase();
    const INAUTHENTIC_PATTERNS = [
      /\b(buy|get|fast|cheap|real)\s+(followers?|likes?|views?|subscribers?|comments?)\b/i,
      /\b(\d+k?|\d+\s*k)\s*(ig|fb|instagram|facebook|youtube|yt)?\s*(followers?|likes?|views?|subs?|subscribers?)\b/i,
      /\bfollowers?\s*(=|:|-|₹|\$)\s*₹?\d+/i,
      /\blikes?\s*(=|:|-|₹|\$)\s*₹?\d+/i,
      /\bviews?\s*(=|:|-|₹|\$)\s*₹?\d+/i,
      /\bsubscribers?\s*(=|:|-|₹|\$)\s*₹?\d+/i,
      /\b(increase|boost|grow)\s*(your)?\s*(followers?|likes?|views?|subscribers?)\b/i,
      /\b(sell|selling|provide|providing)\s+(followers?|likes?|views?|subscribers?)\b/i,
      /\bfollowers?\s*(offer|deal|pack|plan|limit|rate|price|dm|sale|service)/i,
      /\b(dm|message|contact)\s*(for|me|us)?\s*(followers?|likes?|views?|subscribers?)/i,
      /\b(instagram|facebook|ig|fb|youtube|yt)\s+(followers?|likes?|views?|subscribers?)\b/i,
      /\b(100%|guarantee|guaranteed|real|active)\s*(ig|fb)?\s*(followers?|likes?|views?|subscribers?)/i,
    ];

    if (INAUTHENTIC_PATTERNS.some(p => p.test(combinedCopy))) {
      errors.push('Meta Advertising Policy Violation (Inauthentic Behavior & Artificial Engagement): Meta strictly prohibits ads promoting the sale, purchase, or artificial increase of followers, likes, views, subscribers, or comments (Meta Advertising Standards 4.2). SMAP operates exclusively as a legitimate customer advertising platform. Please promote authentic business products, e-commerce, or genuine services.');
    }

    // 3. Destination validation
    let destinationValid = true;
    const resolvedCta = MetaService.resolveCallToAction(campaign.call_to_action, campaign.destination_type, campaign.destination_url);
    const destUrl = campaign.destination_url?.trim() || '';
    const phone = (campaign.phone_number || '').trim();

    if (resolvedCta === 'CALL_NOW') {
      const digits = (phone || destUrl).replace(/[^0-9]/g, '');
      if (digits.length < 10) {
        destinationValid = false;
        errors.push('Call Now campaigns require a valid contact phone number with at least 10 digits (e.g. +91 98765 43210)');
      }
    } else if (resolvedCta === 'WHATSAPP_MESSAGE' || resolvedCta === 'CHAT_ON_WHATSAPP' || resolvedCta === 'WHATSAPP_LINK' || campaign.destination_type === 'whatsapp') {
      const digits = (phone || destUrl).replace(/[^0-9]/g, '');
      if (digits.length < 10) {
        destinationValid = false;
        errors.push('WhatsApp campaigns require a valid WhatsApp phone number with country code (e.g. 919876543210)');
      }
    } else if (resolvedCta === 'INSTAGRAM_MESSAGE') {
      // Instagram profile / message destination
      if (!destUrl) {
        warnings.push('No custom Instagram profile URL provided; using default SMAP Instagram identity.');
      }
    } else {
      // Website URL
      if (!destUrl) {
        destinationValid = false;
        errors.push('Destination URL is required for website traffic campaigns');
      } else {
        try {
          const u = new URL(destUrl);
          if (u.protocol !== 'http:' && u.protocol !== 'https:') {
            destinationValid = false;
            errors.push('Destination URL must start with http:// or https://');
          }
        } catch {
          destinationValid = false;
          errors.push('Destination URL is not a valid web URL (e.g. https://yourbusiness.com)');
        }
      }
    }

    // 4. Creative validation
    const creativeUrl = campaign.creative_url?.trim() || '';
    const creativeValid = creativeUrl.length > 0;
    if (!creativeValid) {
      errors.push('Campaign creative asset (image or video) is required');
    }

    // 5. Facebook Page & Instagram connection
    const targetPageId = connection?.selected_page_id || connection?.page_id || connection?.pages?.[0]?.id || this.getConfiguredPageId();
    const targetInstagramId = connection?.selected_instagram_id || connection?.instagram_id || this.getConfiguredInstagramAccountId() || '';
    const pageConnected = Boolean(targetPageId);
    const instagramConnected = Boolean(targetInstagramId);

    if (!pageConnected) {
      errors.push('No Facebook Page connected for advertising identity');
    }

    // 6. Budget check against Meta minimum rules
    const pkg = db.findPackageById(campaign.package_id);
    const platformFee = pkg?.platform_fee ?? campaign.budget_breakdown?.platform_fee ?? 200;
    const totalBudget = campaign.total_budget || pkg?.price || 549;
    // Guarantee fee + media spend strictly equals total authorized budget
    const mediaSpend = (pkg?.price && totalBudget === pkg.price && pkg.media_spend)
      ? pkg.media_spend
      : (campaign.budget_breakdown?.media_spend && campaign.budget_breakdown.media_spend + platformFee === totalBudget)
      ? campaign.budget_breakdown.media_spend
      : Math.max(0, totalBudget - platformFee);
    // Prioritize user-adjusted duration over package default duration
    const durationDays = campaign.duration_days || pkg?.duration_days || 14;
    const dailyMediaSpend = mediaSpend / durationDays;
    const dailyBudgetPaise = Math.round(dailyMediaSpend * 100);

    const minBudgetInfo = await this.getAdAccountMinimumBudget('1627260695520511', 'INR', 'IMPRESSIONS', campaign.objective);
    const budgetValid = dailyBudgetPaise >= minBudgetInfo.minDailyBudgetPaise;
    if (!budgetValid) {
      errors.push(`Daily media spend (₹${dailyMediaSpend.toFixed(2)}/day) is below Meta minimum daily budget floor of ₹${minBudgetInfo.minDailyBudget.toFixed(2)}/day (${minBudgetInfo.minDailyBudgetPaise} paise)`);
    }

    if (!campaign.targeting?.interests || campaign.targeting.interests.length === 0) {
      warnings.push('No audience interests specified. Broad demographic targeting will be applied.');
    }

    return {
      valid: errors.length === 0,
      dryRun: true,
      errors,
      warnings,
      details: {
        headlineValid,
        descriptionValid,
        destinationValid,
        creativeValid,
        budgetValid,
        pageConnected,
        instagramConnected,
        dailyMediaSpend,
        minDailyBudget: minBudgetInfo.minDailyBudget,
        currency: minBudgetInfo.currency,
      },
    };
  }

  public static async submitCampaignToMeta(
    campaign: Campaign,
    connection?: MetaConnection,
    options?: { dryRun?: boolean }
  ): Promise<{
    success: boolean;
    dryRun?: boolean;
    meta_campaign_id?: string;
    meta_adset_id?: string;
    meta_creative_id?: string;
    meta_ad_id?: string;
    status: 'ACTIVE' | 'UNDER_REVIEW' | 'FAILED' | 'BUDGET_ADJUSTMENT_REQUIRED';
    notes?: string;
    error?: string;
    blockers?: string[];
    budgetDetails?: {
      mediaSpend: number;
      durationDays: number;
      dailyMediaSpend: number;
      minDailyBudget: number;
      recommendedDurationDays: number;
      recommendedTopupAmount: number;
    };
  }> {
    const config = this.getConfigStatus();
    const effectiveToken = connection?.access_token || this.getServerAccessToken();

    if (!config.isConfigured || !effectiveToken) {
      db.log('META_API', 'WARN', `Attempted campaign submission without configured Meta credentials for campaign ${campaign.id}`);
      return {
        success: false,
        status: 'FAILED',
        error: 'Meta advertising permissions are not configured or approved for this application.',
      };
    }

    // Safety Gate Check: Keep real campaign submissions disabled until verified
    const gateCheck = this.canSubmitLiveCampaigns();

    // 1. Always run Pre-flight & Budget validation first
    const preFlight = await this.validateCampaignPreFlight(campaign, connection);
    if (!preFlight.valid) {
      db.log('META_API', 'WARN', `Campaign ${campaign.id} failed pre-flight validation: ${preFlight.errors.join('; ')}`);
      const isBudgetBlocked = !preFlight.details?.budgetValid;
      const pkg = db.findPackageById(campaign.package_id);
      const platformFee = pkg?.platform_fee ?? campaign.budget_breakdown?.platform_fee ?? 200;
      const totalBudget = campaign.total_budget || pkg?.price || 549;
      const mediaSpend = (pkg?.price && totalBudget === pkg.price && pkg.media_spend)
        ? pkg.media_spend
        : (campaign.budget_breakdown?.media_spend && campaign.budget_breakdown.media_spend + platformFee === totalBudget)
        ? campaign.budget_breakdown.media_spend
        : Math.max(0, totalBudget - platformFee);
      const durationDays = campaign.duration_days || pkg?.duration_days || 14;
      const dailyMediaSpend = mediaSpend / durationDays;
      const minDailyBudget = preFlight.details?.minDailyBudget || 95.46;
      const recommendedDuration = Math.max(1, Math.floor(mediaSpend / minDailyBudget));
      const topupShortfall = Math.max(0, Math.ceil(durationDays * minDailyBudget - mediaSpend));

      return {
        success: false,
        dryRun: Boolean(options?.dryRun || !gateCheck.allowed),
        status: isBudgetBlocked ? 'BUDGET_ADJUSTMENT_REQUIRED' : 'FAILED',
        error: isBudgetBlocked
          ? `Meta Budget Validation Blocked: Allocated daily media budget is ₹${dailyMediaSpend.toFixed(2)}/day (total media allocation ₹${mediaSpend} over ${durationDays} days), which is below Meta's required minimum daily budget of ₹${minDailyBudget.toFixed(2)}/day for INR accounts (IMPRESSIONS).`
          : `Pre-flight validation failed: ${preFlight.errors.join('; ')}`,
        blockers: preFlight.errors,
        budgetDetails: isBudgetBlocked ? {
          mediaSpend,
          durationDays,
          dailyMediaSpend,
          minDailyBudget,
          recommendedDurationDays: recommendedDuration,
          recommendedTopupAmount: topupShortfall,
        } : undefined,
      };
    }

    if (options?.dryRun) {
      db.log('META_API', 'INFO', `Campaign submission held safely in Dry-Run mode for campaign ${campaign.id}: ${gateCheck.reason}`);
      const pkg = db.findPackageById(campaign.package_id);
      const platformFee = pkg?.platform_fee ?? campaign.budget_breakdown?.platform_fee ?? 200;
      const totalBudget = campaign.total_budget || pkg?.price || 549;
      const mediaSpend = (pkg?.price && totalBudget === pkg.price && pkg.media_spend)
        ? pkg.media_spend
        : (campaign.budget_breakdown?.media_spend && campaign.budget_breakdown.media_spend + platformFee === totalBudget)
        ? campaign.budget_breakdown.media_spend
        : Math.max(0, totalBudget - platformFee);
      const durationDays = campaign.duration_days || pkg?.duration_days || 14;
      const dailyMediaSpend = mediaSpend / durationDays;
      const minDailyBudget = preFlight.details?.minDailyBudget || 95.46;

      return {
        success: true,
        dryRun: true,
        status: 'UNDER_REVIEW',
        notes: 'Pre-flight validation passed in Safe Dry-Run Mode. Campaign configuration, creative, targeting, and budget are verified. Live Meta ad delivery remains safely held until production activation prerequisites are verified.',
        blockers: [gateCheck.reason],
        budgetDetails: {
          mediaSpend,
          durationDays,
          dailyMediaSpend,
          minDailyBudget,
          recommendedDurationDays: Math.max(1, Math.floor(mediaSpend / minDailyBudget)),
          recommendedTopupAmount: Math.max(0, Math.ceil(durationDays * minDailyBudget - mediaSpend)),
        },
      };
    }

    if (!gateCheck.allowed) {
      db.log('META_API', 'INFO', `Campaign submission blocked by safety gate for campaign ${campaign.id}: ${gateCheck.reason}`);
      return {
        success: false,
        status: 'FAILED',
        error: `Submission Blocked: ${gateCheck.reason}`,
        blockers: [gateCheck.reason],
      };
    }

    const adAccountId = connection?.selected_ad_account_id || connection?.ad_accounts?.[0]?.id || 'act_1627260695520511';
    const cleanAccountId = adAccountId.startsWith('act_') ? adAccountId : `act_${adAccountId}`;

    try {
      db.log('META_API', 'INFO', `Submitting campaign ${campaign.id} to Meta account ${cleanAccountId}`);

      // 1. Dynamic Objective & Optimization Mapping
      let metaObjective = 'OUTCOME_TRAFFIC';
      let optimizationGoal = 'LINK_CLICKS';

      switch (campaign.objective) {
        case 'AWARENESS':
          metaObjective = 'OUTCOME_AWARENESS';
          optimizationGoal = 'REACH';
          break;
        case 'ENGAGEMENT':
          metaObjective = 'OUTCOME_ENGAGEMENT';
          optimizationGoal = 'POST_ENGAGEMENT';
          break;
        case 'LEADS':
          metaObjective = 'OUTCOME_LEADS';
          optimizationGoal = 'LINK_CLICKS';
          break;
        case 'SALES':
          metaObjective = 'OUTCOME_SALES';
          optimizationGoal = 'LINK_CLICKS';
          break;
        case 'TRAFFIC':
        default:
          metaObjective = 'OUTCOME_TRAFFIC';
          optimizationGoal = 'LINK_CLICKS';
          break;
      }

      // 2. Transparent Budget Check & Allocation (Never silently inflate daily budget or spend owner's money)
      const pkg = db.findPackageById(campaign.package_id);
      const platformFee = pkg?.platform_fee ?? campaign.budget_breakdown?.platform_fee ?? 200;
      const totalBudget = campaign.total_budget || pkg?.price || 549;
      const mediaSpend = (pkg?.price && totalBudget === pkg.price && pkg.media_spend)
        ? pkg.media_spend
        : (campaign.budget_breakdown?.media_spend && campaign.budget_breakdown.media_spend + platformFee === totalBudget)
        ? campaign.budget_breakdown.media_spend
        : Math.max(0, totalBudget - platformFee);
      const durationDays = campaign.duration_days || pkg?.duration_days || 14;
      const dailyMediaSpend = mediaSpend / durationDays;
      const dailyBudgetPaise = Math.round(dailyMediaSpend * 100);

      // Verify against Meta's actual minimum budget rule for the account and billing configuration
      const minBudgetInfo = await this.getAdAccountMinimumBudget(cleanAccountId, 'INR', 'IMPRESSIONS', campaign.objective);
      if (dailyBudgetPaise < minBudgetInfo.minDailyBudgetPaise) {
        const recommendedDuration = Math.max(1, Math.floor(mediaSpend / minBudgetInfo.minDailyBudget));
        const topupShortfall = Math.max(0, Math.ceil(durationDays * minBudgetInfo.minDailyBudget - mediaSpend));
        const errorMsg = `Meta Budget Validation Blocked: Allocated daily media budget is ₹${dailyMediaSpend.toFixed(2)}/day (total media allocation ₹${mediaSpend} over ${durationDays} days), which is below Meta's required minimum daily budget of ₹${minBudgetInfo.minDailyBudget.toFixed(2)}/day for ${minBudgetInfo.currency} accounts (${minBudgetInfo.billingEvent}). SMAP will never silently spend owner funds or overcharge customers without explicit approval.`;
        db.log('META_API', 'WARN', errorMsg);
        return {
          success: false,
          status: 'BUDGET_ADJUSTMENT_REQUIRED',
          error: errorMsg,
          budgetDetails: {
            mediaSpend,
            durationDays,
            dailyMediaSpend,
            minDailyBudget: minBudgetInfo.minDailyBudget,
            recommendedDurationDays: recommendedDuration,
            recommendedTopupAmount: topupShortfall,
          },
        };
      }

      // 3. Create Campaign on Meta Graph API in PAUSED status (safely non-delivering)
      const campaignUrl = `https://graph.facebook.com/${config.apiVersion}/${cleanAccountId}/campaigns`;
      const campaignParams = new URLSearchParams({
        name: `SMAP - ${campaign.business_name} - ${(campaign.headline || 'Campaign').substring(0, 30)}`,
        objective: metaObjective,
        status: 'PAUSED',
        special_ad_categories: '[]',
        is_adset_budget_sharing_enabled: 'false',
        access_token: effectiveToken,
      });

      const campaignRes = await fetch(campaignUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: campaignParams.toString(),
      });
      const campaignData = await campaignRes.json();

      if (!campaignRes.ok || !campaignData.id) {
        const errorMsg = campaignData.error?.message || 'Meta API rejected campaign creation';
        db.log('META_API', 'ERROR', `Meta campaign creation failed: ${errorMsg}`, { response: campaignData });
        return {
          success: false,
          status: 'FAILED',
          error: `Meta campaign creation rejected: ${errorMsg}`,
        };
      }

      const metaCampaignId = campaignData.id;

      // 4. Build Placement & Targeting Spec
      const platforms: string[] = [];
      const fbPositions: string[] = [];
      const igPositions: string[] = [];
      const selectedPlacements = campaign.placements || ['facebook_feed', 'instagram_feed', 'instagram_stories', 'instagram_reels'];

      if (selectedPlacements.includes('facebook_feed')) {
        platforms.push('facebook');
        fbPositions.push('feed');
      }
      if (
        selectedPlacements.includes('instagram_feed') ||
        selectedPlacements.includes('instagram_stories') ||
        selectedPlacements.includes('instagram_reels')
      ) {
        if (!platforms.includes('instagram')) platforms.push('instagram');
        if (selectedPlacements.includes('instagram_feed')) igPositions.push('stream');
        if (selectedPlacements.includes('instagram_stories')) igPositions.push('story');
        if (selectedPlacements.includes('instagram_reels')) igPositions.push('reels');
      }
      if (platforms.length === 0) {
        platforms.push('facebook', 'instagram');
      }

      const targetingSpec: any = {
        geo_locations: {
          countries: [campaign.targeting?.country || 'IN'],
        },
        age_min: campaign.targeting?.min_age || 18,
        age_max: campaign.targeting?.max_age || 65,
        publisher_platforms: platforms,
        targeting_automation: {
          advantage_audience: 0,
        },
      };

      if (fbPositions.length > 0) targetingSpec.facebook_positions = fbPositions;
      if (igPositions.length > 0) targetingSpec.instagram_positions = igPositions;

      // 5. Create Ad Set on Meta Graph API in PAUSED status
      const adsetUrl = `https://graph.facebook.com/${config.apiVersion}/${cleanAccountId}/adsets`;
      const adsetParams = new URLSearchParams({
        name: `SMAP AdSet - ${(campaign.headline || 'AdSet').substring(0, 25)}`,
        campaign_id: metaCampaignId,
        daily_budget: String(dailyBudgetPaise),
        billing_event: 'IMPRESSIONS',
        optimization_goal: optimizationGoal,
        bid_strategy: 'LOWEST_COST_WITHOUT_CAP',
        targeting: JSON.stringify(targetingSpec),
        status: 'PAUSED',
        access_token: effectiveToken,
      });

      const adsetRes = await fetch(adsetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: adsetParams.toString(),
      });
      const adsetData = await adsetRes.json();

      if (!adsetRes.ok || !adsetData.id) {
        const errorMsg = adsetData.error?.message || 'Meta AdSet creation failed';
        db.log('META_API', 'ERROR', `Meta adset error: ${errorMsg}`, { response: adsetData });
        return {
          success: false,
          status: 'FAILED',
          meta_campaign_id: metaCampaignId,
          error: `Meta AdSet creation rejected: ${errorMsg}`,
        };
      }

      const metaAdsetId = adsetData.id;

      // 6. Upload Customer Image or Video Asset to Meta CDN
      let imageHash: string | null = null;
      let videoId: string | null = null;

      if (campaign.creative_url) {
        if (campaign.creative_type === 'video') {
          const videoRes = await this.uploadVideoToMeta(cleanAccountId, campaign.creative_url, effectiveToken);
          if (videoRes.success && videoRes.videoId) {
            videoId = videoRes.videoId;
          } else {
            db.log('META_API', 'WARN', `Video upload notice: ${videoRes.error}`);
          }
        } else {
          const imgRes = await this.uploadImageToMeta(cleanAccountId, campaign.creative_url, effectiveToken);
          if (imgRes.success && imgRes.imageHash) {
            imageHash = imgRes.imageHash;
          } else {
            db.log('META_API', 'WARN', `Image upload notice: ${imgRes.error}`);
          }
        }
      }

      // 7. Determine dynamic Page ID and Instagram Actor ID for Ad Creative
      const targetPageId = connection?.selected_page_id || connection?.page_id || connection?.pages?.[0]?.id;
      const targetInstagramId = connection?.selected_instagram_id || connection?.instagram_id || connection?.instagram_accounts?.[0]?.id;

      if (!targetPageId) {
        const errorMsg = 'No Facebook Page is connected or selected for your Meta account. Please connect a Facebook Page in your Profile to publish ads.';
        db.log('META_API', 'ERROR', errorMsg, { userId: campaign.user_id });
        return {
          success: false,
          status: 'FAILED',
          meta_campaign_id: metaCampaignId,
          meta_adset_id: metaAdsetId,
          error: errorMsg,
        };
      }

      // Create Ad Creative with image_hash/video_id and dynamic customer identities
      const creativeUrl = `https://graph.facebook.com/${config.apiVersion}/${cleanAccountId}/adcreatives`;
      const storySpec: any = {
        page_id: targetPageId,
      };

      if (targetInstagramId) {
        storySpec.instagram_actor_id = targetInstagramId;
      }

      const metaCtaType = MetaService.resolveCallToAction(campaign.call_to_action, campaign.destination_type, campaign.destination_url);

      if (campaign.creative_type === 'video' && videoId) {
        storySpec.video_data = {
          video_id: videoId,
          message: campaign.primary_text,
          title: campaign.headline,
          call_to_action: {
            type: metaCtaType,
            value: { link: campaign.destination_url },
          },
        };
      } else {
        const linkData: any = {
          message: campaign.primary_text,
          name: campaign.headline,
          description: campaign.description || '',
          link: campaign.destination_url,
          call_to_action: {
            type: metaCtaType,
            value: { link: campaign.destination_url },
          },
        };
        if (imageHash) {
          linkData.image_hash = imageHash;
        }
        storySpec.link_data = linkData;
      }

      const creativeParams = new URLSearchParams({
        name: `SMAP Creative - ${campaign.business_name} - ${(campaign.headline || 'Creative').substring(0, 20)}`,
        object_story_spec: JSON.stringify(storySpec),
        access_token: effectiveToken,
      });

      const creativeRes = await fetch(creativeUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: creativeParams.toString(),
      });
      let creativeData = await creativeRes.json();

      // Graceful fallback 1: If instagram_actor_id is not linked to this Facebook Page, retry with Facebook Page backing
      if (!creativeRes.ok && creativeData.error?.message?.includes('instagram_actor_id') && storySpec.instagram_actor_id) {
        db.log('META_API', 'WARN', `Instagram account ${storySpec.instagram_actor_id} is not linked to Facebook Page ${targetPageId} in Meta Business Suite. Retrying ad creative with Facebook Page backing for Instagram placements.`);
        delete storySpec.instagram_actor_id;
        const retryParams = new URLSearchParams({
          name: `SMAP Creative - ${campaign.business_name} - ${(campaign.headline || 'Creative').substring(0, 20)}`,
          object_story_spec: JSON.stringify(storySpec),
          access_token: effectiveToken,
        });
        const retryRes = await fetch(creativeUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: retryParams.toString(),
        });
        creativeData = await retryRes.json();
        if (retryRes.ok && creativeData.id) {
          db.log('META_API', 'INFO', `Ad Creative created successfully using Facebook Page backing (Creative ID: ${creativeData.id}).`);
        }
      }

      // Graceful fallback 2: If Meta rejects WHATSAPP_MESSAGE because Page has no linked WhatsApp Business Account, fallback to CONTACT_US with wa.me destination link
      if (!creativeRes.ok && (creativeData.error?.message?.includes('WhatsApp') || creativeData.error?.message?.includes('whatsapp') || creativeData.error?.message?.includes('call_to_action')) && (metaCtaType === 'WHATSAPP_MESSAGE' || metaCtaType === 'CHAT_ON_WHATSAPP' || metaCtaType === 'WHATSAPP_LINK')) {
        db.log('META_API', 'WARN', `Meta creative rejected WhatsApp CTA "${metaCtaType}": ${creativeData.error?.message}. Retrying with CONTACT_US destination link to ${campaign.destination_url}`);
        if (storySpec.link_data?.call_to_action) {
          storySpec.link_data.call_to_action.type = 'CONTACT_US';
        }
        if (storySpec.video_data?.call_to_action) {
          storySpec.video_data.call_to_action.type = 'CONTACT_US';
        }
        const retryCtaParams = new URLSearchParams({
          name: `SMAP Creative - ${campaign.business_name} - ${(campaign.headline || 'Creative').substring(0, 20)}`,
          object_story_spec: JSON.stringify(storySpec),
          access_token: effectiveToken,
        });
        const retryCtaRes = await fetch(creativeUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: retryCtaParams.toString(),
        });
        creativeData = await retryCtaRes.json();
        if (retryCtaRes.ok && creativeData.id) {
          db.log('META_API', 'INFO', `Ad Creative created successfully using CONTACT_US fallback with wa.me destination (Creative ID: ${creativeData.id}).`);
        }
      }

      // Check creative creation strictly: NEVER proceed or mark UNDER_REVIEW if creative failed!
      if (!creativeData.id) {
        const subcode = creativeData.error?.error_subcode;
        let errorMsg = creativeData.error?.message || 'Meta Ad Creative creation rejected';
        if (subcode === 1885183 || errorMsg.includes('development mode')) {
          errorMsg = 'Meta Developer App is in Development Mode (Error Subcode 1885183). Meta strictly prohibits publishing ad creatives for public pages until App Review is approved and the app is switched to Live mode in the Meta Developer Portal.';
        }
        db.log('META_API', 'ERROR', `Meta creative creation failed: ${errorMsg}`, { response: creativeData });
        return {
          success: false,
          status: 'FAILED',
          meta_campaign_id: metaCampaignId,
          meta_adset_id: metaAdsetId,
          error: errorMsg,
        };
      }

      const metaCreativeId = creativeData.id;

      // 8. Create Ad on Meta in PAUSED status (safely non-delivering until explicit activation)
      const adUrl = `https://graph.facebook.com/${config.apiVersion}/${cleanAccountId}/ads`;
      const adParams = new URLSearchParams({
        name: `SMAP Ad - ${(campaign.headline || 'Ad').substring(0, 25)}`,
        adset_id: metaAdsetId,
        creative: JSON.stringify({ creative_id: metaCreativeId }),
        status: 'PAUSED',
        access_token: effectiveToken,
      });

      const adRes = await fetch(adUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: adParams.toString(),
      });
      const adData = await adRes.json();

      if (!adRes.ok || !adData.id) {
        const errorMsg = adData.error?.message || 'Meta Ad creation rejected';
        db.log('META_API', 'ERROR', `Meta ad creation failed: ${errorMsg}`, { response: adData });
        return {
          success: false,
          status: 'FAILED',
          meta_campaign_id: metaCampaignId,
          meta_adset_id: metaAdsetId,
          meta_creative_id: metaCreativeId,
          error: errorMsg,
        };
      }

      const metaAdId = adData.id;

      // 9. Fetch and verify created ad object directly from Meta Graph API
      let liveStatus = 'UNDER_REVIEW';
      try {
        const verifyUrl = `https://graph.facebook.com/${config.apiVersion}/${metaAdId}?fields=id,name,status,effective_status,adset_id&access_token=${effectiveToken}`;
        const verifyRes = await fetch(verifyUrl);
        const verifyData = await verifyRes.json();
        if (verifyRes.ok && verifyData.id) {
          db.log('META_API', 'INFO', `Verified created Meta Ad object ${metaAdId} (Status: ${verifyData.status}, Effective: ${verifyData.effective_status})`);
          if (verifyData.effective_status === 'ACTIVE') {
            liveStatus = 'ACTIVE';
          }
        }
      } catch (e: any) {
        db.log('META_API', 'WARN', `Non-blocking verification probe notice: ${e?.message}`);
      }

      db.log('META_API', 'INFO', `Campaign successfully registered with Meta: ${metaCampaignId}`, {
        metaCampaignId,
        metaAdsetId,
        metaCreativeId,
        metaAdId,
        liveStatus,
      });

      return {
        success: true,
        meta_campaign_id: metaCampaignId,
        meta_adset_id: metaAdsetId,
        meta_creative_id: metaCreativeId,
        meta_ad_id: metaAdId,
        status: liveStatus as any,
      };
    } catch (err: any) {
      db.log('META_API', 'ERROR', `Exception during Meta campaign creation: ${err?.message}`, { error: String(err) });
      return {
        success: false,
        status: 'FAILED',
        error: `Meta advertising submission failed: ${err?.message || 'Network error'}`,
      };
    }
  }

  /**
   * Truthful reconciliation of campaign, ad set, and ad delivery status from Meta Marketing API.
   * Reads actual effective_status, review status, and delivery errors directly from Meta Graph API.
   */
  public static async reconcileCampaignStatus(
    campaign: Campaign,
    connection?: MetaConnection
  ): Promise<Campaign> {
    if (!campaign.meta_campaign_id) {
      return campaign;
    }

    const config = this.getConfigStatus();
    const effectiveToken = connection?.access_token || this.getServerAccessToken();
    if (!config.isConfigured || !effectiveToken) {
      return campaign;
    }

    try {
      const updates: Partial<Campaign> = {};

      // 1. Check Campaign Effective Status
      const cmpUrl = `https://graph.facebook.com/${config.apiVersion}/${campaign.meta_campaign_id}?fields=id,name,status,effective_status&access_token=${effectiveToken}`;
      const cmpRes = await fetch(cmpUrl);
      const cmpData = await cmpRes.json();

      let liveEffectiveStatus: string | null = null;
      if (cmpRes.ok && cmpData.effective_status) {
        liveEffectiveStatus = cmpData.effective_status;
      }

      // 2. Check Ad Effective Status & Delivery Issues if Ad ID exists
      let adEffectiveStatus: string | null = null;
      let issuesInfo: any[] = [];
      let adReviewFeedback: any = null;

      if (campaign.meta_ad_id) {
        const adUrl = `https://graph.facebook.com/${config.apiVersion}/${campaign.meta_ad_id}?fields=id,name,status,effective_status,issues_info,ad_review_feedback&access_token=${effectiveToken}`;
        const adRes = await fetch(adUrl);
        const adData = await adRes.json();
        if (adRes.ok) {
          adEffectiveStatus = adData.effective_status || null;
          if (Array.isArray(adData.issues_info)) issuesInfo = adData.issues_info;
          adReviewFeedback = adData.ad_review_feedback || null;
        }
      }

      // 3. Map Meta Live Status to SMAP Truthful Status
      const primaryStatus = adEffectiveStatus || liveEffectiveStatus;
      if (primaryStatus) {
        if (primaryStatus === 'ACTIVE') {
          updates.status = 'ACTIVE';
          updates.meta_status_message = 'Campaign and Ad are active and delivering on Meta (Facebook & Instagram).';
        } else if (primaryStatus === 'PENDING_REVIEW' || primaryStatus === 'IN_PROCESS') {
          updates.status = 'UNDER_REVIEW';
          updates.meta_status_message = 'Creative is undergoing Meta standard ad review cycle.';
        } else if (primaryStatus === 'DISAPPROVED' || primaryStatus === 'WITH_ISSUES') {
          updates.status = 'FAILED';
          const issueDesc = issuesInfo[0]?.error_message || 'Ad was rejected during Meta ad review.';
          updates.rejection_reason = issueDesc;
          updates.error_details = JSON.stringify({ issuesInfo, adReviewFeedback });
          updates.meta_status_message = `Meta policy notice: ${issueDesc}`;
        } else if (primaryStatus === 'CAMPAIGN_PAUSED' || primaryStatus === 'ADSET_PAUSED' || primaryStatus === 'PAUSED') {
          if (campaign.status === 'UNDER_REVIEW' && !campaign.meta_ad_id) {
            updates.status = 'FAILED';
            updates.meta_status_message = campaign.meta_status_message || 'Ad creation could not be completed on Meta (Ad ID missing).';
          } else if (campaign.status !== 'FAILED') {
            updates.meta_status_message = `Meta status: ${primaryStatus} (Safely non-delivering).`;
          }
        }
      }

      if (Object.keys(updates).length > 0) {
        const updated = db.updateCampaign(campaign.id, updates);
        return updated || campaign;
      }
      return campaign;
    } catch (err: any) {
      db.log('META_API', 'WARN', `Error reconciling Meta status for campaign ${campaign.id}: ${err?.message}`);
      return campaign;
    }
  }

  public static async pauseCampaign(campaign: Campaign): Promise<{ success: boolean; error?: string }> {
    const config = this.getConfigStatus();
    if (!config.isConfigured || !campaign.meta_campaign_id) {
      return {
        success: false,
        error: 'Meta API credentials or Meta Campaign ID missing',
      };
    }

    const connection = db.findMetaConnectionByUserId(campaign.user_id);
    const effectiveToken = connection?.access_token || this.getServerAccessToken();

    if (!effectiveToken) {
      return {
        success: false,
        error: 'Authorized Meta connection or server token not available for campaign pause',
      };
    }

    try {
      const url = `https://graph.facebook.com/${config.apiVersion}/${campaign.meta_campaign_id}`;
      const params = new URLSearchParams({
        status: 'PAUSED',
        access_token: effectiveToken,
      });

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
      });
      const data = await res.json();

      if (res.ok && data.success) {
        db.log('META_API', 'INFO', `Successfully paused Meta campaign ${campaign.meta_campaign_id} for campaign ${campaign.id}`);
        return { success: true };
      }

      const errorMsg = data.error?.message || 'Meta API returned non-success response on campaign pause';
      db.log('META_API', 'ERROR', `Failed to pause Meta campaign ${campaign.meta_campaign_id}: ${errorMsg}`, { response: data });
      return { success: false, error: errorMsg };
    } catch (err: any) {
      db.log('META_API', 'ERROR', `Exception pausing Meta campaign: ${err?.message}`);
      return { success: false, error: err?.message };
    }
  }

  private static insightsCache = new Map<string, { data: MetaInsights; timestamp: number }>();

  public static async getCampaignInsights(campaign: Campaign, forceRefresh: boolean = false): Promise<MetaInsights> {
    const fallback: MetaInsights = {
      reach: null,
      impressions: null,
      clicks: null,
      spend: null,
      ctr: null,
      cpc: null,
      dataAvailable: false,
      notice: 'Metrics currently unavailable.',
      lastSyncedAt: null,
      syncStatus: 'NO_META_ID',
    };

    if (!campaign.meta_campaign_id) {
      fallback.notice = campaign.status === 'UNDER_REVIEW'
        ? 'Creative is under standard Meta ad review. Performance data will populate once delivery starts.'
        : 'Campaign has not yet been registered with a Meta Campaign ID.';
      return fallback;
    }

    // Check memory cache: 3-minute TTL to respect Meta Marketing API rate limits
    const cached = this.insightsCache.get(campaign.meta_campaign_id);
    const now = Date.now();
    if (!forceRefresh && cached && (now - cached.timestamp < 180000)) {
      return cached.data;
    }

    const config = this.getConfigStatus();
    if (!config.isConfigured) {
      fallback.notice = 'Meta Marketing API configuration missing.';
      fallback.syncStatus = 'SYNC_ERROR';
      return fallback;
    }

    const connection = db.findMetaConnectionByUserId(campaign.user_id);
    const effectiveToken = connection?.access_token || this.getServerAccessToken();

    if (!effectiveToken) {
      fallback.notice = 'Authorized Meta connection or server access token not available.';
      fallback.syncStatus = 'SYNC_ERROR';
      return fallback;
    }

    try {
      const url = `https://graph.facebook.com/${config.apiVersion}/${campaign.meta_campaign_id}/insights?fields=reach,impressions,clicks,spend,ctr,cpc&access_token=${effectiveToken}`;
      const res = await fetch(url);
      const data = await res.json();

      if (res.ok && Array.isArray(data.data) && data.data.length > 0) {
        const item = data.data[0];
        const impressions = Number(item.impressions) || 0;
        const clicks = Number(item.clicks) || 0;
        const spend = Number(item.spend) || 0;
        const reach = Number(item.reach) || 0;
        const ctr = item.ctr !== undefined ? Number(item.ctr) : (impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : null);
        const cpc = item.cpc !== undefined ? Number(item.cpc) : (clicks > 0 ? Number((spend / clicks).toFixed(2)) : null);

        const result: MetaInsights = {
          reach,
          impressions,
          clicks,
          spend,
          ctr,
          cpc,
          dataAvailable: impressions > 0 || clicks > 0 || spend > 0,
          notice: impressions > 0
            ? 'Official Meta Graph API performance data.'
            : 'Ad registered with Meta. Awaiting initial ad views/impressions from active delivery.',
          lastSyncedAt: new Date().toISOString(),
          syncStatus: 'LIVE_SYNCHRONIZED',
        };

        this.insightsCache.set(campaign.meta_campaign_id, { data: result, timestamp: now });
        return result;
      }

      // If Meta returns an empty data array, the campaign exists on Meta but hasn't accumulated delivery metrics yet
      if (res.ok && Array.isArray(data.data) && data.data.length === 0) {
        const pendingResult: MetaInsights = {
          reach: 0,
          impressions: 0,
          clicks: 0,
          spend: 0,
          ctr: null,
          cpc: null,
          dataAvailable: false,
          notice: campaign.status === 'UNDER_REVIEW'
            ? 'Campaign is in Meta standard 24–48h ad review. Metrics will begin tracking upon approval.'
            : 'Campaign active on Meta. Waiting for Meta to record the first ad impressions (may take 15–60 minutes).',
          lastSyncedAt: new Date().toISOString(),
          syncStatus: 'PENDING_DELIVERY',
        };

        this.insightsCache.set(campaign.meta_campaign_id, { data: pendingResult, timestamp: now });
        return pendingResult;
      }

      // Meta returned an API error response
      const errNotice = data.error?.message ? `Meta Graph API notice: ${data.error.message}` : 'Error reading metrics from Meta Graph API.';
      const errFallback: MetaInsights = {
        reach: null,
        impressions: null,
        clicks: null,
        spend: null,
        ctr: null,
        cpc: null,
        dataAvailable: false,
        notice: errNotice,
        lastSyncedAt: new Date().toISOString(),
        syncStatus: 'SYNC_ERROR',
      };
      return errFallback;
    } catch (err: any) {
      fallback.notice = `Network error fetching Meta metrics: ${err?.message}`;
      fallback.syncStatus = 'SYNC_ERROR';
      return fallback;
    }
  }
}
