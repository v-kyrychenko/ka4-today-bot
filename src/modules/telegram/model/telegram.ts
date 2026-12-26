import {z} from 'zod';

export const telegramIdentifierSchema = z.number().int().refine((value) => value !== 0);

export const telegramChatSchema = z.looseObject({
    id: telegramIdentifierSchema,
    type: z.string().optional(),
});

export const telegramUserProfileSchema = z.looseObject({
    id: z.number().int().positive(),
    is_bot: z.boolean().default(false),
    username: z.string().optional(),
    first_name: z.string().optional(),
    last_name: z.string().optional(),
    language_code: z.string().optional(),
});

export const telegramPhotoSchema = z.object({
    file_id: z.string().min(1),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    file_size: z.number().int().positive().optional(),
});
export type TelegramPhoto = z.infer<typeof telegramPhotoSchema>;

export const telegramMessageSchema = z.looseObject({
    message_id: z.number().int().optional(),
    text: z.string().optional(),
    photo: z.array(telegramPhotoSchema).min(1).optional(),
    caption: z.string().max(4096).optional(),
    date: z.number().int().positive().optional(),
    chat: telegramChatSchema,
    from: telegramUserProfileSchema.optional(),
});

export const telegramWebhookUpdateSchema = z.looseObject({
    update_id: telegramIdentifierSchema.optional(),
    message: telegramMessageSchema.optional(),
    callback_query: z.looseObject({
        id: z.string(),
        data: z.string().optional(),
        from: telegramUserProfileSchema.optional(),
        message: telegramMessageSchema.optional(),
    })
        .optional(),
});

export class TelegramChat {
    id = 0;
    type?: string;

    constructor(init?: Partial<TelegramChat>) {
        Object.assign(this, init);
    }
}

export function isPrivateChatFromSender(chat: TelegramChat, senderId?: number): boolean {
    return chat.type === 'private' && chat.id > 0 && senderId === chat.id;
}

export class TelegramUserProfile {
    id = 0;
    is_bot = false;
    username?: string;
    first_name?: string;
    last_name?: string;
    language_code?: string;

    constructor(init?: Partial<TelegramUserProfile>) {
        Object.assign(this, init);
    }
}

export class TelegramMessage {
    message_id?: number;
    text?: string;
    photo?: TelegramPhoto[];
    caption?: string;
    date?: number;

    chat = new TelegramChat();
    from?: TelegramUserProfile;

    constructor(init?: Partial<TelegramMessage>) {
        this.message_id = init?.message_id;
        this.text = init?.text;
        this.photo = init?.photo;
        this.caption = init?.caption;
        this.date = init?.date;
        this.chat = new TelegramChat(init?.chat);
        this.from = init?.from ? new TelegramUserProfile(init.from) : undefined;
    }
}

export class TelegramCallbackQuery {
    id = '';
    data?: string;
    from?: TelegramUserProfile;
    message?: TelegramMessage;

    constructor(init?: Partial<TelegramCallbackQuery>) {
        Object.assign(this, init);
        this.from = init?.from ? new TelegramUserProfile(init.from) : undefined;
        this.message = init?.message ? new TelegramMessage(init.message) : undefined;
    }
}

export class TelegramWebhookUpdate {
    update_id?: number;
    message?: TelegramMessage;
    callback_query?: TelegramCallbackQuery;

    constructor(init?: Partial<TelegramWebhookUpdate>) {
        Object.assign(this, init);
        this.message = init?.message ? new TelegramMessage(init.message) : undefined;
        this.callback_query = init?.callback_query ? new TelegramCallbackQuery(init.callback_query) : undefined;
    }
}

export class TelegramUserAccount {
    chatId = 0;
    clientId?: number | null;
    username = '';
    phone?: string | null;
    lang = '';
    isActive = true;
    isBot = false;

    constructor(init?: Partial<TelegramUserAccount>) {
        Object.assign(this, init);
    }
}
