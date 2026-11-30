class ItemsController < ApplicationController
  def index
    return unless user_signed_in?

    goods       = current_user.goods
    user_scans  = Scan.joins(:good).where(goods: { user_id: current_user.id })
    low         = goods.where("quantity <= ?", 5)

    @products_count  = goods.count
    @units_total     = goods.sum(:quantity)
    @low_stock_count = low.count
    @low_stock       = low.order(:quantity, :brand).limit(5)
    @scans_today     = user_scans.where(scanned_at: Time.zone.today.all_day).count
    @recent_scans    = user_scans.includes(:good).order(scanned_at: :desc).limit(5)
  end
  def new
  end

  def create
  end

  def edit
  end

  def update
  end

  def destroy
  end

  def show
  end
end
