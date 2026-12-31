import logging


logger = logging.getLogger('delivery.sms')


def log_customer_sms(order, event, message):
    phone = (order.customer.phone or '').strip()
    if not phone:
        logger.warning(
            'SMS not sent in console mode: order=%s event=%s has no customer phone.',
            order.order_number,
            event,
        )
        return False

    logger.warning(
        'SMS console mode (not sent): order=%s event=%s recipient=***%s message=%s',
        order.order_number,
        event,
        phone[-4:],
        message,
    )
    return True
