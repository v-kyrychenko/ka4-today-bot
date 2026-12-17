import type {ProcessorContext} from '#app/modules/telegram/model/context.js';

export enum ActiveConversationPolicy {
    /** Executes the route without changing the active conversation. */
    Preserve = 'preserve',
    /** Ends the active conversation before executing the route. */
    Preempt = 'preempt',
}

export abstract class BaseRoute {
    activeConversationPolicy = ActiveConversationPolicy.Preserve;

    abstract readonly routeId: string;

    canHandle(text: string | null): boolean {
        return text === this.routeId;
    }

    shouldSendProcessingNotice(): boolean {
        return true;
    }

    abstract execute(context: ProcessorContext): Promise<void>;
}
