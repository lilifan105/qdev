from datetime import datetime

def validate_incident(data, is_update=False):
    """インシデントデータのバリデーション"""
    errors = []
    
    # タイトル
    if not data.get('title'):
        errors.append('title: 必須です')
    elif len(data['title']) > 100:
        errors.append('title: 100文字以内で入力してください')
    
    # 担当者
    if not data.get('assignee'):
        errors.append('assignee: 必須です')
    elif len(data['assignee']) > 50:
        errors.append('assignee: 50文字以内で入力してください')
    
    # 期日
    if not data.get('due_date'):
        errors.append('due_date: 必須です')
    else:
        try:
            due_date = datetime.strptime(data['due_date'], '%Y-%m-%d')
            if not is_update and due_date.date() < datetime.now().date():
                errors.append('due_date: 本日以降の日付を指定してください')
        except ValueError:
            errors.append('due_date: YYYY-MM-DD形式で入力してください')
    
    # 内容
    if not data.get('content'):
        errors.append('content: 必須です')
    elif len(data['content']) > 5000:
        errors.append('content: 5000文字以内で入力してください')
    
    # ステータス（更新時のみ）
    if is_update:
        if data.get('status') and data.get('status') not in ['open', 'closed']:
            errors.append('status: open または closed を指定してください')
        
        # 完了日（ステータスがclosedの場合）
        if data.get('status') == 'closed':
            if not data.get('completed_date'):
                errors.append('completed_date: ステータスがclosedの場合は必須です')
            else:
                try:
                    completed_date = datetime.strptime(data['completed_date'], '%Y-%m-%d')
                    due_date = datetime.strptime(data['due_date'], '%Y-%m-%d')
                    if completed_date.date() < due_date.date():
                        errors.append('completed_date: 期日以降の日付を指定してください')
                except ValueError:
                    errors.append('completed_date: YYYY-MM-DD形式で入力してください')
    
    # 画像URL
    if data.get('image_urls'):
        if not isinstance(data['image_urls'], list):
            errors.append('image_urls: 配列で指定してください')
        elif len(data['image_urls']) > 5:
            errors.append('image_urls: 最大5件まで添付できます')
    
    return errors
